import numpy as np
import pytest

from tools.audio_proc import PICO_ALVO, processar


def _mp3(path, amplitude: float, fala_s: float, silencio_s: float, sr: int = 24000):
    """mp3 sintético: um tom (a 'fala') seguido de silêncio, como o serviço de TTS entrega."""
    import lameenc

    t = np.arange(int(sr * fala_s)) / sr
    tom = amplitude * np.sin(2 * np.pi * 220 * t)
    x = np.concatenate([np.zeros(int(sr * 0.15)), tom, np.zeros(int(sr * silencio_s))])
    enc = lameenc.Encoder()
    enc.set_bit_rate(64)
    enc.set_in_sample_rate(sr)
    enc.set_channels(1)
    enc.set_quality(2)
    path.write_bytes(enc.encode((x * 32767).astype("<i2").tobytes()) + enc.flush())


def _medir(path):
    import miniaudio

    d = miniaudio.mp3_read_file_f32(str(path))
    x = np.asarray(d.samples, dtype=np.float32)
    return len(x) / d.sample_rate, float(np.abs(x).max())


def test_corta_silencio_final_e_mantem_a_fala(tmp_path):
    ent, sai = tmp_path / "ent.mp3", tmp_path / "sai.mp3"
    _mp3(ent, 0.5, fala_s=0.33, silencio_s=1.4)         # ~1,9 s no total, como o TTS
    dur = processar(ent, sai)
    dur_real, _ = _medir(sai)
    assert 0.4 < dur < 0.75, dur                          # fala (0,33) + margens, sem 1,4 s de silêncio
    assert abs(dur - dur_real) < 0.1


def test_normaliza_volume_na_faixa_real_do_tts(tmp_path):
    # picos reais do TTS observados: 0,40 a 0,73
    for amp in (0.4, 0.55, 0.73, 0.9):
        ent, sai = tmp_path / f"e{amp}.mp3", tmp_path / f"s{amp}.mp3"
        _mp3(ent, amp, fala_s=0.3, silencio_s=0.5)
        processar(ent, sai)
        _, pico = _medir(sai)
        assert abs(pico - PICO_ALVO) < 0.06, (amp, pico)


def test_ganho_e_limitado_para_nao_amplificar_ruido(tmp_path):
    ent, sai = tmp_path / "e.mp3", tmp_path / "s.mp3"
    _mp3(ent, 0.1, fala_s=0.3, silencio_s=0.5)   # quase mudo: precisaria de ganho 8,9x
    processar(ent, sai)
    _, pico = _medir(sai)
    assert pico < 0.6, pico                       # ganho limitado a 4x (0,1 -> ~0,4)


def test_audio_mudo_e_rejeitado(tmp_path):
    ent = tmp_path / "mudo.mp3"
    _mp3(ent, 0.0, fala_s=0.3, silencio_s=0.5)
    with pytest.raises(ValueError):
        processar(ent, tmp_path / "x.mp3")
