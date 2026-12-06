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


def check_width(page):
    assert page.evaluate(
        "innerWidth === 390 && document.documentElement.scrollWidth === innerWidth"
    ), "The layout overflows a 390px viewport."


def open_tab(page, name):
    tab = page.get_by_role("link", name=name, exact=True)
    tab.click()
    expect(tab).to_have_attribute("aria-current", "page")
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    expect(page.locator("#now")).to_be_hidden()
    return page.get_by_role("region", name=name, exact=True)


def check_up_next(page):
    section = open_tab(page, "Up Next")
    queue = section.get_by_role("region", name="Queue").get_by_role("listitem")
    expect(queue).to_have_count(6)
    for index, title in enumerate(("The Like Switch", "Die With Zero")):
        expect(queue.nth(index).get_by_role("heading", name=title)).to_be_visible()
    future = section.get_by_role("region", name="Future picks")
    expect(future.get_by_role("heading", name="Built to Sell")).to_be_visible()
    check_width(page)


def check_shelf(page):
    section = open_tab(page, "Shelf")
    stats = section.get_by_role("list", name="Library stats")
    expect(stats).to_be_visible()
    expect(stats.get_by_role("listitem")).to_have_text([
        "4 finished", "1 in progress", "6 queued", "3 on the bench",
        "22h 08m finished listen time", "1 rating in", "3 ratings pending",
    ])
    atomic = section.get_by_role("listitem").filter(has=page.get_by_role("heading", name="Atomic Habits"))
    expect(atomic.get_by_text("7.5/10", exact=True)).to_be_visible()
    mom = section.get_by_role("listitem").filter(has=page.get_by_role("heading", name="The Mom Test"))
    expect(mom.get_by_text("Rating pending", exact=True)).to_be_visible()
    expect(section.get_by_text("Rating pending", exact=True)).to_have_count(3)
    check_width(page)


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
        check_width(page)
        expect(page.locator(".masthead img")).to_have_js_property("naturalWidth", 180)
        capture(page, "now-390.png")

        check_up_next(page)
        capture(page, "up-next-390.png")
        check_shelf(page)
        capture(page, "shelf-390.png")
        page.get_by_role("link", name="Now", exact=True).click()

        page.wait_for_function("navigator.serviceWorker.controller !== null")
        assert page.evaluate("(async () => (await navigator.serviceWorker.ready).scope)()") == URL
        context.set_offline(True)
        assert page.evaluate("navigator.onLine") is False
        response = page.reload()
        assert response and response.from_service_worker, "The offline reload missed the service worker."
        check_now(page)
        check_width(page)
        capture(page, "now-offline-390.png")
        check_up_next(page)
        check_shelf(page)
        browser.close()

    print("390px layout, navigation and offline reload passed.")


if __name__ == "__main__":
    main()
