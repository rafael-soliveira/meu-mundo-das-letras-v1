import pytest

from tools.phon import classificar_silaba, fala_automatica, nivel_palavra, slug_palavra, slug_silaba


@pytest.mark.parametrize(
    "silaba,tipo,dif",
    [
        ("A", "V", 1), ("BA", "CV", 1), ("QUE", "CV", 1), ("GUI", "CV", 1), ("XÍ", "CV", 1),
        ("POR", "CVC", 3), ("COL", "CVC", 3), ("PIN", "NAS", 3), ("TAM", "NAS", 3), ("PÃO", "NAS", 3),
        ("LÃO", "NAS", 3), ("QUEI", "DIT", 3), ("SOU", "DIT", 3), ("IO", "DIT", 3),
        ("NHO", "DIG", 4), ("LHA", "DIG", 4), ("CHE", "DIG", 4), ("TRA", "CCV", 4), ("FLO", "CCV", 4),
    ],
)
def test_classificacao_de_silabas(silaba, tipo, dif):
    assert classificar_silaba(silaba) == (tipo, dif)


def test_nivel_de_palavra():
    assert nivel_palavra([1, 1]) == 1          # BO-LA
    assert nivel_palavra([1, 1, 1]) == 2       # CA-VA-LO
    assert nivel_palavra([1, 3]) == 3          # POR-CO
    assert nivel_palavra([1, 4, 1]) == 4       # GA-LI-NHA


def test_slug_de_silaba_nao_colide_entre_acentos():
    assert slug_silaba("RÉ") != slug_silaba("RE")
    assert slug_silaba("ÇA") != slug_silaba("CA")
    assert slug_silaba("PÃO") != slug_silaba("PAO")
    assert slug_silaba("BA") == "ba"


def test_slug_de_palavra():
    assert slug_palavra("MAÇÃ") == "maca"
    assert slug_palavra("BOLA") == "bola"


def test_fala_automatica_so_acentua_vogal_final_aberta():
    assert fala_automatica("GUA") == "guá"
    assert fala_automatica("POR") == "por"      # sílaba fechada: o TTS lê como a palavra "por"
    assert fala_automatica("CÓP") == "cóp"      # já acentuada: mantém
    assert fala_automatica("A") == "a"          # vogal sozinha não é alterada
