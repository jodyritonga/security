# The exploded phone on the home page, as inline SVG.
#
# Every layer is drawn flat, as a 300 x 620 portrait phone, and then laid down
# with one affine matrix. Layers sit above each other by LIFT units; site.css
# multiplies that by --s, so the page can take the phone apart and close it.
module PhoneDrawing
  MATRIX = [0.80, 0.42, -0.86, 0.40, 533, -248].freeze
  LIFT = { "files" => 0, "engine" => 190, "interface" => 365, "address" => 500 }.freeze
  LABEL_X = 896

  module_function

  def point(x, y)
    a, b, c, d, e, f = MATRIX
    [(a * x + c * y + e).round(1), (b * x + d * y + f).round(1)]
  end

  def flat(inner)
    %(<g transform="matrix(#{MATRIX.join(' ')})">#{inner}</g>)
  end

  def rect(x, y, w, h, r = 0, cls = "d")
    %(<rect class="#{cls}" x="#{x}" y="#{y}" width="#{w}" height="#{h}" rx="#{r}"/>)
  end

  def circle(x, y, r, cls = "d")
    %(<circle class="#{cls}" cx="#{x}" cy="#{y}" r="#{r}"/>)
  end

  def path(d, cls = "d")
    %(<path class="#{cls}" d="#{d}"/>)
  end

  def text(x, y, size, words, cls = "t")
    %(<text class="#{cls}" x="#{x}" y="#{y}" font-size="#{size}">#{words}</text>)
  end

  # A solid sheet: its lower face, the two edges that show, then the top face.
  def plate(x, y, w, h, r, thickness, inner)
    left = point(x + 0.319 * r, y + h - 0.268 * r)
    right = point(x + w - 0.319 * r, y + 0.268 * r)
    face = rect(x, y, w, h, r, "o")
    edges = [left, right].map { |px, py| "M#{px} #{py}v#{thickness}" }.join
    %(<g transform="translate(0 #{thickness})">#{flat(face)}</g>#{path(edges, 'e')}#{flat(face + inner)})
  end

  def chip(x, y, w, h)
    pins = (1..(w / 7)).map { |i| "M#{x + i * 7 - 2} #{y}v-5M#{x + i * 7 - 2} #{y + h}v5" }.join
    rect(x, y, w, h, 2, "s") + path(pins) + circle(x + 6, y + 6, 1.6)
  end

  def files
    screws = [[24, 28], [276, 28], [24, 592], [276, 592], [188, 292]].map { |x, y| circle(x, y, 6) + path("M#{x - 4} #{y}h8M#{x} #{y - 4}v8") }.join
    cameras = [[236, 92], [236, 164]].map { |x, y| circle(x, y, 28, "s") + circle(x, y, 20) + circle(x, y, 11) + circle(x, y, 4) }.join
    coil = [16, 24, 32, 40, 48, 56].map { |r| circle(106, 420, r) }.join
    traces = (0..6).map { |i| "M#{214 + i * 7} 470v#{18 + i * 5}l#{i.even? ? 8 : -8} 10v#{34 - i * 3}" }.join
    speaker = (0..5).map { |i| circle(48 + i * 11, 598, 2.6) }.join + (0..5).map { |i| circle(197 + i * 11, 598, 2.6) }.join
    plate(0, 0, 300, 620, 46, 34,
          rect(9, 9, 282, 602, 38) + path("M34 46h166v176h66v58H34z", "s") +
          chip(56, 74, 56, 56) + chip(132, 82, 42, 28) + chip(56, 160, 35, 28) + chip(112, 160, 63, 42) +
          rect(28, 306, 158, 236, 10, "s") + coil + path("M62 542v14h40v-14") +
          rect(200, 306, 72, 250, 6, "s") + chip(214, 326, 42, 42) + chip(214, 396, 42, 56) + traces +
          rect(122, 590, 56, 15, 7) + speaker + cameras + screws)
  end

  # The page: text, and a picture that turns into pixels.
  def engine
    hill = lambda { |x| 420 - 46 * Math.sin((x - 30) / 34.0) - 20 * Math.sin((x - 30) / 15.0) }
    curve = "M30 #{hill.call(30).round(1)}" + (31..150).step(4).map { |x| "L#{x} #{hill.call(x).round(1)}" }.join
    low = "M30 470" + (34..150).step(4).map { |x| "L#{x} #{(476 + 14 * Math.sin(x / 19.0)).round(1)}" }.join
    cells = (0..9).flat_map do |c|
      (0..14).map do |r|
        x = 150 + c * 12
        y = 330 + r * 12
        next if y + 6 < hill.call(x + 6)

        rect(x, y, 12, 12, 0, (r + c).even? || y > 470 ? "p" : "d")
      end
    end.compact.join
    lines = [120, 138, 156, 192, 210, 228, 246, 282, 300].each_with_index.map { |y, i| "M30 #{y}h#{[240, 226, 168, 240, 232, 214, 150, 240, 96][i]}" }.join
    plate(0, 0, 300, 620, 40, 6,
          path("M30 88h150", "s") + path(lines) + rect(30, 330, 240, 180, 0, "s") + path(curve, "s") + path(low) + cells +
          circle(72, 356, 11) + path("M30 534h240M30 552h226M30 570h132"))
  end

  # What the browser draws over the page: a Paste button and a payment sheet.
  def interface
    plate(0, 0, 300, 620, 40, 6,
          rect(12, 38, 276, 58, 29, "x") + rect(92, 214, 116, 48, 10, "s") + text(114, 245, 21, "Paste") +
          path("M1 372h298", "s") + path("M130 388h40") + rect(28, 418, 52, 36, 5, "s") + path("M28 430h52") +
          text(94, 443, 19, "Card") + rect(150, 420, 118, 32, 4, "h") + path("M28 478h190M28 496h120") +
          rect(28, 530, 244, 54, 27, "s") + text(118, 564, 21, "Pay"))
  end

  # The address bar, with the end it hides running off the phone.
  def address
    hidden = flat(path("M288 38h132a29 29 0 0 1 0 58H288z", "h") + text(294, 74, 20, ".evil.test", "th"))
    lock = rect(30, 63, 15, 12, 2, "k") + path("M33 63v-4a4.5 4.5 0 0 1 9 0v4", "s")
    hidden + plate(12, 38, 276, 58, 29, 9, lock + text(58, 74, 20, "mybank.example"))
  end

  def label(key, number, name, count)
    from = key == "address" ? point(449, 67) : point(300 - 0.319 * 42, 0.268 * 42)
    start = from[1] + (key == "files" ? 17 : 0)
    y = key == "address" ? start - 62 : start # keeps labels 1 and 2 apart
    records = "#{count} #{count == 1 ? 'CVE' : 'CVEs'}"
    <<~SVG
      <a class="lab" href="#part-#{key}"><path class="hit" d="M#{LABEL_X - 10} #{y - 44}h330v84h-330z"/>
      <path class="lead" d="M#{from[0] + 5} #{start}#{"L#{from[0] + 24} #{y}" unless y == start}H#{LABEL_X - 16}"/><circle class="dot" cx="#{from[0] + 5}" cy="#{start}" r="4"/>
      <text class="no" x="#{LABEL_X}" y="#{y + 8}">#{number}</text><text class="nm" x="#{LABEL_X + 34}" y="#{y + 8}">#{name}</text><text class="ct" x="#{LABEL_X + 34}" y="#{y + 38}">#{records}</text></a>
    SVG
  end

  # parts: [{ key:, name:, count: }], top layer first.
  def render(parts)
    corners = [[14, 607], [300 - 14, 13], [287, 607]].map { |x, y| point(x, y) }
    axes = corners.map { |x, y| "M#{x} #{y}V#{y - LIFT.fetch('interface')}" }.join
    layers = parts.each_with_index.map { |part, i| [part, i + 1] }.reverse.map do |part, number|
      key = part.fetch(:key)
      %(<g class="layer layer-#{key}" style="--z:#{-LIFT.fetch(key)}">#{send(key)}#{label(key, number, part.fetch(:name), part.fetch(:count))}</g>)
    end
    %(<svg class="phone" viewBox="-6 -762 1236 980" role="group" aria-label="A phone taken apart into #{parts.length} layers, with the number of CVEs found in each"><path class="axis" d="#{axes}"/>#{layers.join}</svg>)
  end

  # One layer on its own, for the inner pages.
  def single(key)
    box = key == "address" ? "360 -262 520 260" : "-6 -254 790 424"
    %(<svg class="phone solo" viewBox="#{box}" aria-hidden="true"><g class="layer">#{send(key)}</g></svg>)
  end
end
