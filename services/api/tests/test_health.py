from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient

from app.main import DATA_DIR, app

client = TestClient(app)


def test_health_ok_and_data_writable():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["dataWritable"] is True


def test_health_is_correct_under_concurrent_requests():
    """Regressão: um arquivo de sonda com nome fixo gerava corrida entre requisições
    simultâneas e o health respondia 'degraded' sem motivo."""

    def call(_):
        # TestClient próprio por thread, como requisições independentes
        return TestClient(app).get("/api/health").json()

    with ThreadPoolExecutor(max_workers=16) as pool:
        results = list(pool.map(call, range(400)))

    assert all(r["status"] == "ok" and r["dataWritable"] is True for r in results)


def test_health_leaves_no_probe_files_behind():
    client.get("/api/health")
    assert list(DATA_DIR.glob(".write-probe*")) == []
