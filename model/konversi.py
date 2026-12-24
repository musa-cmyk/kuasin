"""Kuasin - mengubah BiRefNet lite menjadi model hapus latar untuk HP.
Copyright (C) 2026 musa-cmyk · Ruang Digital, SPDX-License-Identifier: GPL-3.0-or-later

Pakai: python konversi.py <folder BiRefNet> <bobot.pth> <folder hasil>
Hasil: hapus-latar-teliti.onnx (1024) dan hapus-latar-cepat.onnx (512), keduanya memakai satu berkas hapus-latar.bin.
Bobot disimpan 8 bit per kanal, perhitungannya tetap angka desimal, jadi hasilnya nyaris sama dengan aslinya.
"""
import hashlib, os, sys, tempfile
import numpy as np, onnx, torch
from onnx import TensorProto, helper, numpy_helper

REPO, BOBOT, HASIL = sys.argv[1:4]
SHA_BOBOT = '6a1e050c6ec2697e5ed268455df544782b023acf8643ab771250979094875ab1'
UKURAN = {'teliti': 1024, 'cepat': 512}
sha = lambda berkas: hashlib.sha256(open(berkas, 'rb').read()).hexdigest()
assert sha(BOBOT) == SHA_BOBOT, 'berkas bobot bukan yang diharapkan'

sys.path.insert(0, REPO)
import config
awal = config.Config.__init__
def atur(self):
    awal(self)
    self.bb, self.compile, self.SDPA_enabled = 'swin_v1_t', False, False
    self.lateral_channels_in_collection = [1536, 768, 384, 192]
    self.cxt = self.lateral_channels_in_collection[1:][::-1][-self.cxt_num:]
config.Config.__init__ = atur
from models.birefnet import BiRefNet
from torch.onnx import register_custom_op_symbolic, symbolic_helper

def deform_conv(g, x, bobot, geser, mask, bias, sh, sw, ph, pw, dh, dw, grup, grup_geser, pakai_mask):
    """operasi DeformConv bawaan ONNX: jauh lebih hemat memori daripada dipecah jadi ribuan operasi kecil"""
    angka = lambda nilai: symbolic_helper._get_const(nilai, 'i', 'nilai')
    if symbolic_helper._is_none(bias):
        bias = g.op('Constant', value_t=torch.zeros(bobot.type().sizes()[0]))
    return g.op('DeformConv', x, bobot, geser, bias, mask, kernel_shape_i=bobot.type().sizes()[2:], strides_i=[angka(sh), angka(sw)],
        pads_i=[angka(ph), angka(pw)] * 2, dilations_i=[angka(dh), angka(dw)], group_i=angka(grup), offset_group_i=angka(grup_geser))
register_custom_op_symbolic('torchvision::deform_conv2d', deform_conv, 19)

isi = {k.replace('_orig_mod.', ''): v for k, v in torch.load(BOBOT, map_location='cpu', weights_only=True).items()}
isi = {'squeeze_module.0.' + k[10:] if k.startswith('squeeze_0.') else k: v for k, v in isi.items()}
jaringan = BiRefNet(bb_pretrained=False).eval()
jaringan.load_state_dict(isi, strict=True)

def lebur():
    """menyatukan Conv dengan BatchNorm sesudahnya. Dihitung presisi ganda di sini, karena hasil pengekspor PyTorch berbeda tipis
    menurut jenis prosesor, dan sidik jari berkasnya jadi tidak tetap"""
    asal, pasangan, kait = {}, [], []
    for modul in jaringan.modules():
        if type(modul) is torch.nn.Conv2d:
            kait.append(modul.register_forward_hook(lambda m, masuk, keluar: asal.update({id(keluar): (m, keluar)})))
        elif type(modul) is torch.nn.BatchNorm2d:
            kait.append(modul.register_forward_pre_hook(lambda m, masuk: pasangan.append((asal[id(masuk[0])][0], m)) if id(masuk[0]) in asal else None))
    with torch.no_grad():
        jaringan(torch.zeros(1, 3, 512, 512))
    for satu in kait: satu.remove()
    nama = {modul: nama for nama, modul in jaringan.named_modules()}
    for conv, bn in dict.fromkeys(pasangan):
        assert sum(c is conv for c, _ in dict.fromkeys(pasangan)) == 1
        kali = bn.weight.detach().double().numpy() / np.sqrt(bn.running_var.double().numpy() + bn.eps)
        geser = conv.bias.detach().double().numpy() if conv.bias is not None else 0
        geser = (geser - bn.running_mean.double().numpy()) * kali + bn.bias.detach().double().numpy()
        conv.weight = torch.nn.Parameter(torch.from_numpy((conv.weight.detach().double().numpy() * kali.reshape(-1, 1, 1, 1)).astype(np.float32)))
        conv.bias = torch.nn.Parameter(torch.from_numpy(geser.astype(np.float32)))
        induk, _, anak = nama[bn].rpartition('.')
        setattr(jaringan.get_submodule(induk), anak, torch.nn.Identity())
    print(len(dict.fromkeys(pasangan)), 'pasang Conv dan BatchNorm dilebur')
lebur()

class HapusLatar(torch.nn.Module):
    """masukan: RGB, (nilai 0-255 - 128) / 256. Hasil: peluang objek utama, 0-1"""
    def __init__(self):
        super().__init__()
        self.jaringan = jaringan
        self.register_buffer('rata', torch.tensor([.485, .456, .406]).view(1, 3, 1, 1))
        self.register_buffer('simpang', torch.tensor([.229, .224, .225]).view(1, 3, 1, 1))
    def forward(self, gambar):
        return self.jaringan(((gambar * 256 + 128) / 255 - self.rata) / self.simpang)[-1].sigmoid()

def padatkan(nilai):
    pilihan = []
    for sumbu in range(2):
        if nilai.shape[sumbu] * 4 > nilai.size * .06: continue
        lain = tuple(i for i in range(nilai.ndim) if i != sumbu)
        skala = np.maximum(np.abs(nilai).max(axis=lain) / 127, 1e-8).astype(np.float32)
        bentuk = [-1 if i == sumbu else 1 for i in range(nilai.ndim)]
        bulat = np.clip(np.rint(nilai / skala.reshape(bentuk)), -127, 127).astype(np.int8)
        pilihan.append((float(((bulat * skala.reshape(bentuk) - nilai) ** 2).mean()), sumbu, skala, bulat))
    return min(pilihan, key=lambda p: p[0])[1:] if pilihan else None

os.makedirs(HASIL, exist_ok=True)
gudang, letak = bytearray(), {}
for mutu, ukuran in UKURAN.items():
    with tempfile.TemporaryDirectory() as sementara, torch.no_grad():
        berkas = sementara + '/a.onnx'
        torch.onnx.export(HapusLatar(), torch.zeros(1, 3, ukuran, ukuran), berkas, opset_version=19, dynamo=False, input_names=['input'], output_names=['output'])
        model = onnx.load(berkas)
    graf, awalan, simpan = model.graph, [], []
    for tensor in graf.initializer:
        nilai = numpy_helper.to_array(tensor)
        padat = padatkan(nilai) if tensor.data_type == TensorProto.FLOAT and nilai.ndim > 1 and nilai.size >= 4096 else None
        if padat is None:
            simpan.append(tensor); continue
        sumbu, skala, bulat = padat
        kunci = hashlib.sha256(bulat.tobytes()).digest() #bobot yang sama hanya disimpan sekali
        if os.environ.get('RINCI'): print('RINCI', mutu, tensor.name, nilai.shape, sumbu, hashlib.sha256(nilai.tobytes()).hexdigest()[:12], kunci.hex()[:12])
        if kunci not in letak:
            gudang.extend(b'\0' * (-len(gudang) % 64)); letak[kunci] = len(gudang); gudang.extend(bulat.tobytes())
        luar = TensorProto(name=tensor.name + '_q', data_type=TensorProto.INT8, dims=bulat.shape, data_location=TensorProto.EXTERNAL)
        for k, v in dict(location='hapus-latar.bin', offset=letak[kunci], length=bulat.size).items():
            luar.external_data.add(key=k, value=str(v))
        simpan += [luar, numpy_helper.from_array(skala, tensor.name + '_s')]
        awalan.append(helper.make_node('DequantizeLinear', [tensor.name + '_q', tensor.name + '_s'], [tensor.name], axis=sumbu))
    operasi = awalan + list(graf.node)
    del graf.initializer[:], graf.node[:]
    graf.initializer.extend(simpan); graf.node.extend(operasi)
    onnx.save(model, f'{HASIL}/hapus-latar-{mutu}.onnx')
open(f'{HASIL}/hapus-latar.bin', 'wb').write(gudang)
for nama in sorted(os.listdir(HASIL)):
    print(nama, os.path.getsize(f'{HASIL}/{nama}'), sha(f'{HASIL}/{nama}'))
