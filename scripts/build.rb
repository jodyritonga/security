#!/usr/bin/env ruby

require "cgi"
require "erb"
require "fileutils"
require "json"
require "time"

ROOT = File.expand_path("..", __dir__)
BASE_PATH = "/security"
SITE_ORIGIN = "https://jodyritonga.github.io"

# Book-cloth colours, one per vendor, so each vendor's records read as a series
# on the shelf. Light cloths take dark ink; dark cloths take cream foil.
CLOTH = {
  "Google" => { cloth: "#2f4a3b", foil: "#eadfc6" },
  "Microsoft" => { cloth: "#2b3c55", foil: "#e6dcc4" },
  "Apple" => { cloth: "#6c2d28", foil: "#efe1c8" },
  "Mozilla" => { cloth: "#b38d4a", foil: "#241d12" }
}.freeze
DEFAULT_CLOTH = { cloth: "#4b4f55", foil: "#e8dec8" }.freeze

# Spine proportions cycle so the shelf never looks machine-ruled.
SPINE_HEIGHTS = [93, 89, 100, 91, 96, 90, 94].freeze
SPINE_WIDTHS = [64, 58, 70, 60, 66, 57, 62].freeze

NUMBER_WORDS = %w[zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty].freeze

class SiteBuilder
  def initialize
    @discoveries = JSON.parse(File.read(File.join(ROOT, "content", "data", "discoveries.json")))
    @writeups = [] # Draft write-ups stay local until publication is authorized.
  end

  def h(value)
    CGI.escapeHTML(value.to_s)
  end

  def base(path = "/")
    normalized = path.start_with?("/") ? path : "/#{path}"
    normalized == "/" ? "#{BASE_PATH}/" : "#{BASE_PATH}#{normalized}"
  end

  def absolute(path = "/")
    "#{SITE_ORIGIN}#{base(path)}"
  end

  def format_date(value)
    Time.parse(value).strftime("%-d %b %Y")
  end

  def number_word(count)
    NUMBER_WORDS[count] || count.to_s
  end

  def vendors
    @discoveries.map { |d| d.fetch("vendor") }.uniq.sort
  end

  def vendor_counts
    vendors.map { |v| [v, @discoveries.count { |d| d.fetch("vendor") == v }] }
  end

  def sentence_list(items)
    return items.join if items.length < 2
    "#{items[0..-2].join(', ')} and #{items.last}"
  end

  def record_anchor(discovery)
    discovery.fetch("id").downcase
  end

  def nav_link(label, path, key)
    current = @active_nav == key ? ' aria-current="page"' : ""
    %(<a href="#{base(path)}"#{current}>#{h(label)}</a>)
  end

  def call_number(discovery)
    discovery.fetch("id").split("-").map { |part| "<span>#{h(part)}</span>" }.join
  end

  # One record as a book spine. Without JavaScript the spine is a plain link to
  # the catalogue card; site.js upgrades the shelf into a tab list.
  def spine(discovery, index)
    cloth = CLOTH.fetch(discovery.fetch("vendor"), DEFAULT_CLOTH)
    anchor = record_anchor(discovery)
    style = [
      "--cloth:#{cloth[:cloth]}",
      "--foil:#{cloth[:foil]}",
      "--h:#{SPINE_HEIGHTS[index % SPINE_HEIGHTS.length]}%",
      "--w:#{SPINE_WIDTHS[index % SPINE_WIDTHS.length]}px"
    ].join(";")
    band = %w[band-a band-b band-c][index % 3]
    <<~HTML.strip
      <a class="spine #{band}" id="spine-#{anchor}" href="#{base("/discoveries/")}##{anchor}" data-slip="slip-#{anchor}" style="#{style}" aria-label="#{h(discovery.fetch("id"))}: #{h(discovery.fetch("title"))}">
        <span class="spine-text"><span class="spine-title">#{h(discovery.fetch("spine", discovery.fetch("product")))}</span><span class="spine-sub">#{h(discovery.fetch("class"))}</span></span>
        <span class="spine-vendor">#{h(discovery.fetch("vendor"))}</span>
        <span class="spine-label" aria-hidden="true">#{call_number(discovery)}</span>
      </a>
    HTML
  end

  def slip(discovery, index)
    anchor = record_anchor(discovery)
    hidden = index.zero? ? "" : " hidden"
    <<~HTML.strip
      <div class="slip" id="slip-#{anchor}"#{hidden}>
        <p class="slip-meta"><span>#{h(discovery.fetch("id"))}</span><span>#{h(discovery.fetch("vendor"))}</span><time datetime="#{h(discovery.fetch("date"))}">#{h(format_date(discovery.fetch("date")))}</time></p>
        <h3>#{h(discovery.fetch("title"))}</h3>
        <p class="slip-summary">#{h(discovery.fetch("summary"))}</p>
        <p class="slip-links"><a href="#{h(discovery.fetch("cve_url"))}" rel="noreferrer">CVE record&nbsp;↗</a><a href="#{h(discovery.fetch("reference"))}" rel="noreferrer">Vendor advisory&nbsp;↗</a></p>
      </div>
    HTML
  end

  def shelf
    spines = @discoveries.each_with_index.map { |d, i| spine(d, i) }.join("\n")
    slips = @discoveries.each_with_index.map { |d, i| slip(d, i) }.join("\n")
    <<~HTML
      <div class="shelf" data-shelf>
        <div class="shelf-row" data-shelf-row>
          #{spines}
          <span class="bookend" aria-hidden="true"></span>
        </div>
        <div class="shelf-board" aria-hidden="true"></div>
        <div class="slips" aria-live="polite">
          #{slips}
        </div>
      </div>
    HTML
  end

  # One record as a library index card: call number in the corner, the vendor
  # as main entry, a typed body, subject tracings, and the rod hole.
  def catalog_card(discovery)
    anchor = record_anchor(discovery)
    <<~HTML.strip
      <article class="catcard" id="#{anchor}">
        <p class="catcard-call" aria-label="Call number #{h(discovery.fetch("id"))}">#{call_number(discovery)}</p>
        <div class="catcard-body">
          <p class="catcard-main">#{h(discovery.fetch("vendor"))}.</p>
          <h2>#{h(discovery.fetch("title"))}.</h2>
          <p class="catcard-imprint">#{h(discovery.fetch("product"))}, <time datetime="#{h(discovery.fetch("date"))}">#{h(format_date(discovery.fetch("date")))}</time>.</p>
          <p class="catcard-summary">#{h(discovery.fetch("summary"))}</p>
          <p class="catcard-tracings">1. #{h(discovery.fetch("class"))}. 2. #{h(discovery.fetch("product"))}.</p>
          <p class="catcard-links"><a href="#{h(discovery.fetch("cve_url"))}" rel="noreferrer">CVE record&nbsp;↗</a><a href="#{h(discovery.fetch("reference"))}" rel="noreferrer">Vendor advisory&nbsp;↗</a></p>
        </div>
        <span class="catcard-hole" aria-hidden="true"></span>
      </article>
    HTML
  end

  def render(template)
    path = File.join(ROOT, "templates", "#{template}.erb")
    ERB.new(File.read(path), trim_mode: "-").result(binding)
  end

  def write_page(output:, template:, title:, description:, active:, canonical:, running_head: nil, body_class: "", social_image: nil, og_type: "website", article: nil)
    @page_title = title
    @page_description = description
    @active_nav = active
    @canonical_path = canonical
    @running_head = running_head
    @body_class = body_class
    @social_image = social_image
    @og_type = og_type
    @article = article
    @content = render(template)
    destination = File.join(ROOT, output)
    FileUtils.mkdir_p(File.dirname(destination))
    File.write(destination, render("layout"))
  end

  def build_feeds
    routes = ["/", "/discoveries/", "/method/", "/about/"]
    routes.concat(@writeups.map { |writeup| "/blog/#{writeup.fetch("slug")}/" })
    sitemap = routes.map { |route| "  <url><loc>#{h(absolute(route))}</loc></url>" }.join("\n")
    File.write(File.join(ROOT, "sitemap.xml"), %(<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n#{sitemap}\n</urlset>\n))

    writeup_items = @writeups.map do |writeup|
      article_url = absolute("/blog/#{writeup.fetch("slug")}/")
      <<~XML
        <item>
          <title>#{h(writeup.fetch("title"))}</title>
          <link>#{h(article_url)}</link>
          <guid>#{h(article_url)}</guid>
          <pubDate>#{Time.parse(writeup.fetch("date")).rfc2822}</pubDate>
          <description>#{h(writeup.fetch("excerpt"))}</description>
        </item>
      XML
    end

    discovery_items = @discoveries.map do |discovery|
      record_url = absolute("/discoveries/##{record_anchor(discovery)}")
      <<~XML
        <item>
          <title>#{h(discovery.fetch("id"))}: #{h(discovery.fetch("title"))}</title>
          <link>#{h(record_url)}</link>
          <guid>#{h(record_url)}</guid>
          <pubDate>#{Time.parse(discovery.fetch("date")).rfc2822}</pubDate>
          <description>#{h(discovery.fetch("summary"))}</description>
        </item>
      XML
    end
    items = (writeup_items + discovery_items).join
    File.write(File.join(ROOT, "feed.xml"), %(<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Jody Ritonga — Security Research</title><link>#{absolute("/discoveries/")}</link><description>Public CVE records and coordinated vulnerability disclosures by Jody Ritonga.</description>#{items}</channel></rss>\n))
    File.write(File.join(ROOT, "robots.txt"), "User-agent: *\nAllow: /\nSitemap: #{absolute("/sitemap.xml")}\n")
  end

  def unpublish_blog
    FileUtils.rm_rf(File.join(ROOT, "research"))
    FileUtils.rm_rf(File.join(ROOT, "notes"))
  end

  def build
    unpublish_blog

    write_page(
      output: "index.html",
      template: "home",
      title: "Jody Ritonga — Security Research",
      description: "Jody Ritonga is an independent security researcher in Tangerang, Indonesia, working on browser and Android security. #{number_word(@discoveries.length).capitalize} public CVEs.",
      active: "home",
      canonical: "/",
      body_class: "home"
    )
    write_page(
      output: "discoveries/index.html",
      template: "discoveries",
      title: "Catalogue — Jody Ritonga",
      description: "Public CVE records and coordinated vulnerability disclosures by Jody Ritonga, filed newest first.",
      active: "discoveries",
      canonical: "/discoveries/",
      running_head: "Catalogue"
    )
    @writeups.each do |writeup|
      @article_content = File.read(File.join(ROOT, writeup.fetch("content_file")))
      write_page(
        output: "blog/#{writeup.fetch("slug")}/index.html",
        template: "article",
        title: "#{writeup.fetch("title")} — Jody Ritonga",
        description: writeup.fetch("excerpt"),
        active: "blog",
        canonical: "/blog/#{writeup.fetch("slug")}/",
        running_head: writeup.fetch("title"),
        body_class: "article",
        social_image: writeup.fetch("cover"),
        og_type: "article",
        article: writeup
      )
    end
    write_page(
      output: "method/index.html",
      template: "method",
      title: "Method — Jody Ritonga",
      description: "How Jody Ritonga approaches human-led, LLM-assisted vulnerability research and evidence-driven validation.",
      active: "method",
      canonical: "/method/",
      running_head: "Method"
    )
    write_page(
      output: "about/index.html",
      template: "about",
      title: "About the author — Jody Ritonga",
      description: "About Jody Ritonga, an independent browser, mobile, and web application security researcher in Indonesia.",
      active: "about",
      canonical: "/about/",
      running_head: "About the author"
    )
    write_page(
      output: "404.html",
      template: "not_found",
      title: "Errata — Jody Ritonga",
      description: "The requested page could not be found.",
      active: nil,
      canonical: "/404.html",
      running_head: "Errata"
    )
    build_feeds
    puts "Built Jody Ritonga portfolio with #{@discoveries.length} public records and #{@writeups.length} write-ups."
  end
end

SiteBuilder.new.build
