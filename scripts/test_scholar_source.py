"""Offline data-provider tests using synthetic HTML and an invented API key."""

import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request

from test_scholar_papers import ID, OTHER_ID, article, block, profile, snapshot
from test_scholar_stats import HTML
from update_scholar_stats import (
    SCHOLAR_ID, ScholarApiRedirectHandler, fetch_api_profile_page, fetch_profile_page,
    fetch_stats, update_stats,
)

KEY = "synthetic-key+for/tests"


@patch.dict("os.environ", {"SERPAPI_API_KEY": KEY})
class ScholarSourceTests(unittest.TestCase):
    def test_configured_api_reuses_profile_parser_and_preserves_zero_counts(self):
        with patch("update_scholar_stats.build_opener") as build, patch("update_scholar_stats.urlopen") as direct:
            build.return_value.open.return_value = io.BytesIO(profile(article(count="", cited=False)).encode())
            with contextlib.redirect_stdout(io.StringIO()) as log:
                result = fetch_stats()
        direct.assert_not_called()
        request = build.return_value.open.call_args.args[0]
        url = urlsplit(request.full_url)
        self.assertEqual((url.scheme, url.netloc, url.path), ("https", "serpapi.com", "/search"))
        self.assertEqual(parse_qs(url.query), {
            "engine": ["google_scholar_author"], "author_id": [SCHOLAR_ID],
            "hl": ["en"], "start": ["0"], "num": ["100"], "output": ["html"], "api_key": [KEY],
        })
        self.assertEqual(result["citations"], 1234)
        self.assertEqual(result["h_index"], 12)
        self.assertEqual(result["papers"][ID]["citations"], 0)
        self.assertIn("SerpApi", log.getvalue())
        self.assertNotIn(KEY, log.getvalue())

    def test_api_pagination_uses_verified_article_offset(self):
        with patch("update_scholar_stats.build_opener") as build:
            build.return_value.open.side_effect = [
                io.BytesIO(profile(more=True).encode()),
                io.BytesIO(profile(article(OTHER_ID, "7")).encode()),
            ]
            with contextlib.redirect_stdout(io.StringIO()):
                stats = fetch_stats()
        offsets = [parse_qs(urlsplit(call.args[0].full_url).query)["start"]
                   for call in build.return_value.open.call_args_list]
        self.assertEqual(offsets, [["0"], ["1"]])
        self.assertEqual(stats["papers"][OTHER_ID]["citations"], 7)

    def test_wrong_profile_and_error_payload_are_not_accepted(self):
        pages = [profile().replace("Hongjie Fang", "Someone Else"), json.dumps({"error": KEY})]
        for page in pages:
            with self.subTest(page=page), patch("update_scholar_stats.build_opener") as build:
                build.return_value.open.return_value = io.BytesIO(page.encode())
                with contextlib.redirect_stdout(io.StringIO()), self.assertRaisesRegex(ValueError, "Expected Scholar profile"):
                    fetch_stats()

    def test_api_errors_do_not_leak_key_or_fall_back_to_another_network_request(self):
        errors = [HTTPError(f"https://serpapi.com/search?api_key={KEY}", 401, KEY, {}, None),
                  HTTPError(f"https://serpapi.com/search?api_key={KEY}", 429, KEY, {}, None),
                  URLError(f"Network problem at URL with secret {KEY}")]
        for error in errors:
            with self.subTest(error=type(error).__name__), patch("update_scholar_stats.build_opener") as build:
                build.return_value.open.side_effect = error
                with patch("update_scholar_stats.urlopen") as direct, self.assertRaises(ValueError) as caught:
                    fetch_profile_page()
                direct.assert_not_called()
                self.assertEqual(build.return_value.open.call_count, 1)
                self.assertNotIn(KEY, str(caught.exception))

    def test_quota_failure_preserves_verified_snapshot_and_timestamp(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            homepage, cache, report = root / "index.html", root / "cache.json", root / "summary.md"
            homepage.write_text(HTML + block())
            cache.write_text(json.dumps(snapshot()))
            with patch("update_scholar_stats.build_opener") as build:
                build.return_value.open.side_effect = HTTPError("https://serpapi.com/search", 429, KEY, {}, None)
                with contextlib.redirect_stdout(io.StringIO()) as log:
                    self.assertFalse(update_stats(cache, homepage, fetch_stats, summary_path=report))
            self.assertEqual(json.loads(cache.read_text()), snapshot())
            self.assertIn("HTTP 429", report.read_text())
            self.assertNotIn(KEY, log.getvalue() + report.read_text() + homepage.read_text())

    def test_oversized_response_is_rejected(self):
        with patch("update_scholar_stats.build_opener") as build:
            build.return_value.open.return_value = io.BytesIO(b"x" * 2_000_001)
            with self.assertRaisesRegex(ValueError, "large"):
                fetch_api_profile_page(KEY)

    def test_no_key_keeps_direct_fetch_available_locally(self):
        with patch.dict("os.environ", {"SERPAPI_API_KEY": ""}), patch("update_scholar_stats.urlopen") as direct:
            direct.return_value = io.BytesIO(profile().encode())
            with patch("update_scholar_stats.build_opener") as build:
                self.assertIn("Hongjie Fang", fetch_profile_page())
                build.assert_not_called()
        self.assertEqual(urlsplit(direct.call_args.args[0].full_url).netloc, "scholar.google.com")

    def test_api_key_cannot_be_redirected_to_another_host_or_plain_http(self):
        request = Request(f"https://serpapi.com/search?api_key={KEY}")
        handler = ScholarApiRedirectHandler()
        for url in ("https://example.com/", "http://serpapi.com/", "https://serpapi.com.example.com/"):
            with self.subTest(url=url), self.assertRaisesRegex(ValueError, "redirect"):
                handler.redirect_request(request, None, 302, "Found", {}, url)


if __name__ == "__main__":
    unittest.main()
