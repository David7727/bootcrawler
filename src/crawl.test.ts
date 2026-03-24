import { extractPageData } from "./crawl";
import { getURLsFromHTML, getImagesFromHTML } from "./crawl";
import { test, expect } from "vitest";
import {
  normalizeURL,
  getHeadingFromHTML,
  getFirstParagraphFromHTML,
} from "./crawl";

// normalizeURL tests
test("strip https", () => {
  const input = "https://blog.boot.dev/path";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("strip http", () => {
  const input = "http://blog.boot.dev/path";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("remove trailing slash", () => {
  const input = "https://blog.boot.dev/path/";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

test("uppercase hostname", () => {
  const input = "https://BLOG.boot.dev/path";
  const actual = normalizeURL(input);
  const expected = "blog.boot.dev/path";
  expect(actual).toBe(expected);
});

// getHeadingFromHTML tests
test("getHeadingFromHTML basic h1", () => {
  const input = `<html><body><h1>Test Title</h1></body></html>`;
  const actual = getHeadingFromHTML(input);
  const expected = "Test Title";
  expect(actual).toBe(expected);
});

test("getHeadingFromHTML fallback h2", () => {
  const input = `<html><body><h2>Fallback Title</h2></body></html>`;
  const actual = getHeadingFromHTML(input);
  const expected = "Fallback Title";
  expect(actual).toBe(expected);
});

test("getHeadingFromHTML none", () => {
  const input = `<html><body><p>No heading</p></body></html>`;
  const actual = getHeadingFromHTML(input);
  const expected = "";
  expect(actual).toBe(expected);
});

// getFirstParagraphFromHTML tests
test("getFirstParagraphFromHTML main priority", () => {
  const input = `
    <html><body>
      <p>Outside paragraph.</p>
      <main>
        <p>Main paragraph.</p>
      </main>
    </body></html>
  `;
  const actual = getFirstParagraphFromHTML(input);
  const expected = "Main paragraph.";
  expect(actual).toBe(expected);
});

test("getFirstParagraphFromHTML fallback", () => {
  const input = `
    <html><body>
      <p>First paragraph.</p>
      <p>Second paragraph.</p>
    </body></html>
  `;
  const actual = getFirstParagraphFromHTML(input);
  const expected = "First paragraph.";
  expect(actual).toBe(expected);
});

test("getFirstParagraphFromHTML none", () => {
  const input = `<html><body><h1>No paragraph</h1></body></html>`;
  const actual = getFirstParagraphFromHTML(input);
  const expected = "";
  expect(actual).toBe(expected);
});
test("getURLsFromHTML absolute", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <a href="https://example.com/page">Link</a>
  </body></html>`;

  const actual = getURLsFromHTML(html, base);
  const expected = ["https://example.com/page"];

  expect(actual).toEqual(expected);
});

test("getURLsFromHTML relative", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <a href="/path/one">Link</a>
  </body></html>`;

  const actual = getURLsFromHTML(html, base);
  const expected = ["https://crawler-test.com/path/one"];

  expect(actual).toEqual(expected);
});

test("getURLsFromHTML multiple", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <a href="/one">One</a>
    <a href="/two">Two</a>
  </body></html>`;

  const actual = getURLsFromHTML(html, base);
  const expected = [
    "https://crawler-test.com/one",
    "https://crawler-test.com/two",
  ];

  expect(actual).toEqual(expected);
});
test("getImagesFromHTML relative", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <img src="/logo.png" />
  </body></html>`;

  const actual = getImagesFromHTML(html, base);
  const expected = ["https://crawler-test.com/logo.png"];

  expect(actual).toEqual(expected);
});

test("getImagesFromHTML absolute", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <img src="https://example.com/image.png" />
  </body></html>`;

  const actual = getImagesFromHTML(html, base);
  const expected = ["https://example.com/image.png"];

  expect(actual).toEqual(expected);
});

test("getImagesFromHTML missing src", () => {
  const base = "https://crawler-test.com";
  const html = `<html><body>
    <img alt="no src" />
  </body></html>`;

  const actual = getImagesFromHTML(html, base);
  const expected: string[] = [];

  expect(actual).toEqual(expected);
});
test("extractPageData basic", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <h1>Test Title</h1>
      <p>This is the first paragraph.</p>
      <a href="/link1">Link 1</a>
      <img src="/image1.jpg" alt="Image 1">
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);

  const expected = {
    url: "https://crawler-test.com",
    heading: "Test Title",
    first_paragraph: "This is the first paragraph.",
    outgoing_links: ["https://crawler-test.com/link1"],
    image_urls: ["https://crawler-test.com/image1.jpg"],
  };

  expect(actual).toEqual(expected);
});
test("extractPageData no heading", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <p>Paragraph only.</p>
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);

  expect(actual.heading).toBe("");
});
test("extractPageData multiple resources", () => {
  const inputURL = "https://crawler-test.com";
  const inputBody = `
    <html><body>
      <h1>Title</h1>
      <p>Paragraph.</p>
      <a href="/a">A</a>
      <a href="/b">B</a>
      <img src="/img1.png">
      <img src="/img2.png">
    </body></html>
  `;

  const actual = extractPageData(inputBody, inputURL);

  expect(actual.outgoing_links).toEqual([
    "https://crawler-test.com/a",
    "https://crawler-test.com/b",
  ]);

  expect(actual.image_urls).toEqual([
    "https://crawler-test.com/img1.png",
    "https://crawler-test.com/img2.png",
  ]);
});
