import re

import pytest

from tools.content import carregar
from tools.phon import fold
from tools.tts import INDEX, itens
from tools.validate import checar_midia


@pytest.fixture(scope="module")
def c():
    return carregar()


def test_conteudo_sem_erros(c):
    assert c.errors == []


def test_alfabeto_completo(c):
    assert [l["id"] for l in c.letras] == list("abcdefghijklmnopqrstuvwxyz")
    assert sum(1 for l in c.letras if l["tipo"] == "vogal") == 5
    for l in c.letras:
        assert l["maiuscula"] == l["id"].upper() and l["minuscula"] == l["id"]


def test_todas_as_familias_silabicas_do_plano(c):
    textos = {s["texto"] for s in c.silabas}
    for consoante in "BCDFGJLMNPRSTVXZ":
        for v in "AEIOU":
            assert consoante + v in textos, f"falta {consoante}{v}"
    for s in ("QUE", "QUI", "GUE", "GUI"):
        assert s in textos
    for dig in ("CH", "LH", "NH"):
        for v in "AEIOU":
            assert dig + v in textos
    for grupo in ("BR", "PR", "TR", "CR", "GR", "FL"):
        for v in "AEIOU":
            assert grupo + v in textos


def test_encontros_vocalicos_do_plano(c):
    textos = {e["texto"] for e in c.encontros}
    for e in ("AI", "EI", "OI", "UI", "AU", "OU", "IA"):
        assert e in textos
    assert {v["texto"] for v in c.vogais} == set("AEIOU")


def test_ids_seguros_para_url_e_arquivo(c):
    for s in c.silabas:
        assert re.fullmatch(r"[a-z0-9_]+", s["id"]), s["id"]
    for p in c.palavras:
        assert re.fullmatch(r"[a-z0-9_]+", p["id"]), p["id"]
    ids = [i.id for i in itens(c)]
    assert len(ids) == len(set(ids))
    assert all(re.fullmatch(r"[a-z0-9_-]+", i) for i in ids)


def test_toda_silaba_tem_texto_para_pronuncia(c):
    for s in c.silabas:
        assert s["fala"].strip(), f"sílaba {s['texto']} sem fala"


def test_silabas_formam_as_palavras(c):
    por_id = {s["id"]: s for s in c.silabas}
    for p in c.palavras:
        assert "".join(p["silabasTexto"]) == p["texto"]
        if not p["estrangeira"]:
            assert "".join(por_id[i]["texto"] for i in p["silabas"]) == p["texto"]


def test_exemplos_de_bola_casa_gato_do_plano(c):
    p = {x["texto"]: x for x in c.palavras}
    assert p["BOLA"]["silabasTexto"] == ["BO", "LA"]
    assert p["CASA"]["silabasTexto"] == ["CA", "SA"]
    assert p["GATO"]["silabasTexto"] == ["GA", "TO"]
    assert p["PATO"]["silabasTexto"] == ["PA", "TO"]
    assert p["MALA"]["silabasTexto"] == ["MA", "LA"]
    assert p["BOLA"]["nivel"] == 1 and p["CAVALO"]["nivel"] == 2


def test_vocabulario_cobre_as_categorias_do_plano(c):
    cats = {}
    for p in c.palavras:
        cats[p["categoria"]] = cats.get(p["categoria"], 0) + 1
    esperadas = {"animais", "frutas", "alimentos", "brinquedos", "casa", "familia", "corpo", "cores",
                 "natureza", "escola", "profissoes", "transportes"}
    assert esperadas <= set(cats)
    assert all(cats[k] >= 7 for k in esperadas), cats
    assert len(c.palavras) >= 200


def test_todos_os_niveis_de_palavra_tem_conteudo(c):
    niveis = {p["nivel"] for p in c.palavras if p["nivel"]}
    assert niveis == {1, 2, 3, 4}


def test_toda_letra_tem_exemplo_que_comeca_com_ela(c):
    ids = {p["id"]: p for p in c.palavras}
    for l in c.letras:
        assert fold(ids[l["exemplo"]]["texto"]).startswith(l["id"])


def test_nenhuma_imagem_repetida_entre_palavras(c):
    imgs = [p["imagemEmoji"] for p in c.palavras]
    assert len(imgs) == len(set(imgs))


def test_falas_da_mascote_sem_mensagens_negativas(c):
    proibidas = ["errado", "errou", "burr", "péssimo", "ruim", "fracass", "não é assim"]
    textos = [f["texto"].lower() for fs in c.falas.values() for f in fs] + [i["texto"].lower() for i in c.instrucoes]
    for t in textos:
        assert not any(w in t for w in proibidas), t
    # frases do plano
    todos = " ".join(textos)
    for f in ("parabéns!", "você conseguiu!", "que inteligente!", "vamos tentar novamente?", "vou te ajudar!"):
        assert f in todos


@pytest.mark.skipif(not INDEX.exists(), reason="mídia ainda não gerada (rode `tools build`)")
def test_midia_completa_e_valida(c):
    assert checar_midia(c) == []


@pytest.mark.skipif(not INDEX.exists(), reason="mídia ainda não gerada (rode `tools build`)")
def test_audios_sem_silencio_excessivo_e_com_duracao_plausivel():
    """Regressão: o TTS devolve ~1,4 s de silêncio no fim; o pós-processamento deve cortá-lo."""
    import json

    idx = json.loads(INDEX.read_text(encoding="utf-8"))
    for k, r in idx.items():
        if k.startswith(("sil-", "vogal-", "enc-", "letra-nome-")) and not r["lento"]:
            assert r["duracao"] <= 1.3, f"{k}: {r['duracao']}s (silêncio não cortado?)"
        if k.startswith("pal-"):
            assert r["duracao"] <= 2.0, f"{k}: {r['duracao']}s"
        assert r["duracao"] >= 0.3, f"{k}: {r['duracao']}s (curto demais)"


@pytest.mark.skipif(not INDEX.exists(), reason="mídia ainda não gerada (rode `tools build`)")
def test_pronuncias_incertas_estao_marcadas_para_revisao(c):
    """Pronúncia derivada por regra, dígrafos/encontros consonantais e o som isolado das letras
    não podem passar como 'aprovados': ficam na fila de revisão humana."""
    import json

    idx = json.loads(INDEX.read_text(encoding="utf-8"))
    assert all(idx[f"letra-som-{l['id']}"]["precisaGravacao"] for l in c.letras)
    for s in c.silabas:
        if s["falaAuto"] or s["grupo"] in ("digrafos", "encontros_consonantais"):
            assert idx[f"sil-{s['id']}"]["falaAuto"], s["texto"]
