"""Check the built app at phone width and optionally capture screenshots."""

import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4173/the-library/"


def check_now(page):
    expect(page.locator(".wordmark")).to_have_text("The Library")
    expect(page.locator(".wordmark")).to_be_visible()
    expect(page.get_by_role("heading", name="How to Win Friends and Influence People")).to_be_visible()
    expect(page.get_by_text("Not started", exact=True)).to_be_visible()
    expect(page.locator("blockquote")).not_to_have_text("")
    expect(page.locator("blockquote")).to_be_visible()
    expect(page.locator("figcaption")).to_have_text("— James Clear, Atomic Habits")
    expect(page.locator("figcaption")).to_be_visible()
    expect(page.get_by_text("“Did not read today yet.”", exact=True)).to_be_visible()
    expect(page.get_by_role("link", name="Open in Spotify")).to_have_attribute(
        "href", "https://open.spotify.com/show/3UfAQ6yAJQqHjifKaQ2Nm5"
    )
    for name in ("Now", "Up Next", "Shelf"):
        expect(page.get_by_role("link", name=name, exact=True)).to_be_visible()
    assert page.evaluate(
        "innerWidth === 390 && document.documentElement.scrollWidth === innerWidth"
    ), "The layout overflows a 390px viewport."


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chrome", help="Path to a local Chrome executable")
    parser.add_argument("--screenshots", type=Path, help="Optional screenshot directory")
    args = parser.parse_args()

    def capture(page, name):
        if args.screenshots:
            args.screenshots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=args.screenshots / name, full_page=True)

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.chrome)
        context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            is_mobile=True,
            has_touch=True,
        )
        page = context.new_page()
        redirect = context.request.get(URL.rstrip("/"), max_redirects=0)
        assert redirect.status == 308
        assert redirect.headers["location"] == "/the-library/"
        page.goto(URL)
        check_now(page)
        expect(page.locator(".masthead img")).to_have_js_property("naturalWidth", 180)
        capture(page, "now-390.png")

        for name in ("Up Next", "Shelf"):
            tab = page.get_by_role("link", name=name, exact=True)
            tab.click()
            expect(tab).to_have_attribute("aria-current", "page")
            expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
            expect(page.get_by_role("region", name=name).get_by_text("Coming in a later phase.")).to_be_visible()
            expect(page.locator("#now")).to_be_hidden()
            if name == "Up Next":
                capture(page, "now-up-next-placeholder-390.png")
        page.get_by_role("link", name="Now", exact=True).click()

        page.wait_for_function("navigator.serviceWorker.controller !== null")
        assert page.evaluate("(async () => (await navigator.serviceWorker.ready).scope)()") == URL
        context.set_offline(True)
        assert page.evaluate("navigator.onLine") is False
        response = page.reload()
        assert response and response.from_service_worker, "The offline reload missed the service worker."
        check_now(page)
        capture(page, "now-offline-390.png")
        browser.close()

    print("390px layout, navigation and offline reload passed.")


if __name__ == "__main__":
    main()
