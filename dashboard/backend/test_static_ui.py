import tempfile
import unittest
from pathlib import Path
from fastapi import FastAPI
from fastapi.testclient import TestClient
from dashboard.backend.static_ui import install_ui

class StaticUITests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        (self.root/"assets").mkdir()
        (self.root/"index.html").write_text("<html>playground</html>",encoding="utf-8")
        (self.root/"assets"/"app.js").write_text("console.log('test')",encoding="utf-8")
        (self.root/"private.json").write_text("private",encoding="utf-8")
        app=FastAPI()
        @app.get("/api/v1/health")
        def health(): return {"status":"ok"}
        install_ui(app,self.root)
        self.client=TestClient(app)
    def test_index(self):
        r=self.client.get("/")
        self.assertEqual(r.status_code,200)
        self.assertIn("playground",r.text)
        self.assertEqual(r.headers["cache-control"],"no-store")
        self.assertIn("frame-ancestors 'none'",r.headers["content-security-policy"])
    def test_assets(self):
        self.assertEqual(self.client.get("/assets/app.js").status_code,200)
    def test_no_repository_access(self):
        for path in ("/private.json","/data/evidence/test.json","/assets/%2e%2e/private.json"):
            self.assertEqual(self.client.get(path).status_code,404)
    def test_api_not_shadowed(self):
        self.assertEqual(self.client.get("/api/v1/health").json(),{"status":"ok"})
        self.assertEqual(self.client.get("/api/v1/unknown").status_code,404)
    def test_missing_build(self):
        (self.root/"index.html").unlink()
        self.assertEqual(self.client.get("/").status_code,503)
