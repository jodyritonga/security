#!/usr/bin/env ruby

require "cgi"
require "digest"
require "erb"
require "fileutils"
require "json"
require "date"
require "time"

ROOT = File.expand_path("..", __dir__)
BASE_PATH = "/security"
SITE_ORIGIN = "https://jodyritonga.github.io"

# Order of the browser tiles and filters. New browsers are appended after these.
BROWSER_ORDER = %w[Chrome Edge Safari Firefox].freeze

# CVEs with a drawing on the home page, in the order they are shown. Each one is
# templates/figures/<id>.svg. Any other CVE is listed below the drawings, so only
# draw a bug once the vendor has published how it worked.
FIGURES = %w[CVE-2026-102312 CVE-2026-113204 CVE-2026-95321 CVE-2026-12323 CVE-2026-40416 CVE-2026-91717 CVE-2026-141706].freeze

NUMBER_WORDS = %w[zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty].freeze

class SiteBuilder
  def initialize
    @discoveries = JSON.parse(File.read(File.join(ROOT, "content", "data", "discoveries.json")))
    @acknowledgements = JSON.parse(File.read(File.join(ROOT, "content", "data", "acknowledgements.json")))
    @fixed = JSON.parse(File.read(File.join(ROOT, "content", "data", "fixed.json")))
    @leaderboard = JSON.parse(File.read(File.join(ROOT, "content", "data", "leaderboard.json")))
    @writeups = JSON.parse(File.read(File.join(ROOT, "content", "data", "writeups.json"))) # only what the vendor knows will be public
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

  # A file's address changes with its contents, so a browser never pairs a new
  # page with an old stylesheet or script.
  def asset(path)
    "#{base(path)}?v=#{Digest::SHA256.file(File.join(ROOT, path)).hexdigest[0, 8]}"
  end

  def format_date(value)
    Time.parse(value).strftime("%-d %b %Y")
  end

  def number_word(count)
    NUMBER_WORDS[count] || count.to_s
  end

  def browser_counts
    found = @discoveries.map { |d| d.fetch("browser") }.uniq
    (BROWSER_ORDER & found | found).map { |b| [b, @discoveries.count { |d| d.fetch("browser") == b }] }
  end

  def android_count
    @discoveries.count { |d| d["android"] }
  end

  # Filter buttons on the CVE page: [label, count]. "Android" cuts across browsers.
  def filters
    [["Android", android_count]] + browser_counts
  end

  def tags(discovery)
    [discovery.fetch("browser"), ("Android" if discovery["android"])].compact.join(" ").downcase
  end

  def spoofing_count
    @discoveries.count { |d| d.fetch("kind") == "spoofing" }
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

  # The local font subsets have no arrow glyphs, so arrows are drawn.
  def arrow(direction = :out)
    path = direction == :out ? "M5 11 11 5M6 5h5v5" : "M3 8h10M9 4l4 4-4 4"
    %(<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="#{path}"/></svg>)
  end

  def out_link(label, url)
    %(<a href="#{h(url)}" rel="noreferrer">#{h(label)}#{arrow}</a>)
  end

  def rating(discovery)
    return "" unless discovery["rating"]

    level = discovery.fetch("rating")
    %(<span class="rating rating-#{h(level.downcase)}">#{h(level)}<span class="rated-by">, rated by #{h(discovery.fetch("rated_by"))}</span></span>)
  end

  def record_links(discovery)
    links = [["CVE record", discovery.fetch("cve_url")], ["#{discovery.fetch("vendor")} advisory", discovery.fetch("reference")]]
    links << ["Bug report", discovery["issue"]] if discovery["issue"]
    links.concat(discovery.fetch("extra_links", []).map { |l| [l.fetch("label"), l.fetch("url")] })
    links.map { |label, url| out_link(label, url) }.join
  end

  def record(discovery)
    also = discovery["also_credited"]
    <<~HTML.strip
      <article class="record" id="#{record_anchor(discovery)}" data-tags="#{h(tags(discovery))}">
        <div class="record-side">
          <p class="id">#{h(discovery.fetch("id"))}</p>
          <p>#{h(discovery.fetch("product"))}</p>
          <time datetime="#{h(discovery.fetch("date"))}">#{h(format_date(discovery.fetch("date")))}</time>
          #{rating(discovery)}
        </div>
        <div class="record-main">
          <h2>#{h(discovery.fetch("title"))}</h2>
          <p>#{h(discovery.fetch("summary"))}</p>
          <dl class="specs">#{specs(discovery)}</dl>
          #{also ? "<p class=\"small\">Shared credit with #{h(sentence_list(also))}</p>" : ""}
          <p class="links">#{record_links(discovery)}</p>
        </div>
      </article>
    HTML
  end

  def drawn
    FIGURES.map { |id| @discoveries.find { |d| d.fetch("id") == id } }.compact
  end

  def undrawn
    @discoveries - drawn
  end

  def figure(discovery)
    File.read(File.join(ROOT, "templates", "figures", "#{record_anchor(discovery)}.svg")).strip
  end

  def level(discovery)
    discovery["rating"] ? %(<span class="#{discovery["rating"] == "High" ? "high" : ""}">#{h(discovery["rating"])}</span>) : ""
  end

  def days_to_release(discovery)
    return unless discovery["reported"]

    (Date.parse(discovery.fetch("date")) - Date.parse(discovery.fetch("reported"))).to_i
  end

  def specs(discovery)
    days = days_to_release(discovery)
    rows = [["Component", discovery["component"]], ["Bug class", discovery["class"]], ["Fixed in", discovery["fixed"]], ["Report to release", days && "#{days} days"]]
    rows.select(&:last).map { |k, v| "<div><dt>#{h(k)}</dt><dd>#{h(v)}</dd></div>" }.join
  end

  # The interactive drawing in a write-up. templates/figures/<figure>.svg is moved by assets/js/<story>.js.
  def try_it(story:, figure:, text:, legend:, options:, button:)
    choices = options.each_with_index.map { |(value, label), i| %(<label><input type="radio" name="which" value="#{h(value)}"#{" checked" if i.zero?}>#{h(label)}</label>) }.join
    <<~HTML
      <section class="try" data-story="#{h(story)}">
        <div class="try-text">
          <h2>Try it</h2>
          <p>#{h(text)}</p>
          <fieldset class="switch" data-controls hidden><legend class="sr">#{h(legend)}</legend>#{choices}</fieldset>
          <button type="button" data-tap data-controls hidden>#{h(button)}</button>
          <ol class="log" data-log aria-live="polite"></ol>
        </div>
        <div class="plate">#{File.read(File.join(ROOT, "templates", "figures", "#{figure}.svg")).strip}</div>
      </section>
    HTML
  end

  def render(template)
    path = File.join(ROOT, "templates", "#{template}.erb")
    ERB.new(File.read(path), trim_mode: "-").result(binding)
  end

  def write_page(output:, template:, title:, description:, active:, canonical:, body_class: "", social_image: nil, og_type: "website", article: nil, script: nil)
    @page_title = title
    @page_description = description
    @active_nav = active
    @canonical_path = canonical
    @body_class = body_class
    @social_image = social_image
    @og_type = og_type
    @article = article
    @script = script # the page's own machine, from assets/js
    @content = render(template)
    destination = File.join(ROOT, output)
    FileUtils.mkdir_p(File.dirname(destination))
    File.write(destination, render("layout"))
  end

  def build_feeds
    routes = ["/", "/discoveries/", "/blog/", "/method/", "/about/"]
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
      description: "Jody Ritonga is an independent security researcher in Tangerang, Indonesia, working on Android and browser security. #{number_word(@discoveries.length).capitalize} public CVEs.",
      active: "home",
      canonical: "/",
      body_class: "home",
      script: "scene"
    )
    write_page(
      output: "discoveries/index.html",
      template: "discoveries",
      title: "CVEs — Jody Ritonga",
      description: "Every public CVE credited to Jody Ritonga, newest first, with what went wrong and where it was fixed.",
      active: "discoveries",
      canonical: "/discoveries/",
      script: "board"
    )
    write_page(
      output: "blog/index.html",
      template: "blog",
      title: "Blog — Jody Ritonga",
      description: "Write-ups by Jody Ritonga about Android and browser bugs, in plain words, once they are fixed.",
      active: "blog",
      canonical: "/blog/",
      script: "printer"
    )
    @writeups.each do |writeup|
      @article_content = ERB.new(File.read(File.join(ROOT, writeup.fetch("content_file"))), trim_mode: "-").result(binding)
      write_page(
        output: "blog/#{writeup.fetch("slug")}/index.html",
        template: "article",
        title: "#{writeup.fetch("title")} — Jody Ritonga",
        description: writeup.fetch("excerpt"),
        active: "blog",
        canonical: "/blog/#{writeup.fetch("slug")}/",
        body_class: "on-paper",
        social_image: writeup["cover"],
        og_type: "article",
        article: writeup,
        script: writeup["script"]
      )
    end
    write_page(
      output: "method/index.html",
      template: "method",
      title: "How I work — Jody Ritonga",
      description: "How Jody Ritonga approaches human-led, LLM-assisted vulnerability research and evidence-driven validation.",
      active: "method",
      canonical: "/method/",
      body_class: "on-paper",
      script: "machine"
    )
    write_page(
      output: "about/index.html",
      template: "about",
      title: "About — Jody Ritonga",
      description: "About Jody Ritonga, an independent Android and browser security researcher in Indonesia.",
      active: "about",
      canonical: "/about/",
      body_class: "on-red",
      script: "wire"
    )
    write_page(
      output: "404.html",
      template: "not_found",
      title: "Page not found — Jody Ritonga",
      description: "The requested page could not be found.",
      active: nil,
      canonical: "/404.html",
      body_class: "on-red"
    )
    build_feeds
    puts "Built Jody Ritonga portfolio with #{@discoveries.length} public records and #{@writeups.length} write-up#{"s" unless @writeups.length == 1}."
  end
end

if ARGV.first == "card"
  puts SiteBuilder.new.render("social_card")
else
  SiteBuilder.new.build
end
