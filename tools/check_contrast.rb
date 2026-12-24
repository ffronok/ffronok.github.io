#!/usr/bin/env ruby
# Checks that every theme is complete and easy to read (WCAG AA, 4.5 to 1).
# Run it from the main folder: ruby tools/check_contrast.rb
require "yaml"

root = File.expand_path("..", __dir__)
fonts = YAML.load_file("#{root}/_data/fonts.yml")
config = YAML.load_file("#{root}/_config.yml")
problems = []

def rgb(hex) = hex[1..].scan(/../).map { |c| c.to_i(16) }
def hex(rgb) = "#" + rgb.map { |c| format("%02x", c.round) }.join
def mix(a, b, share) = hex(rgb(a).zip(rgb(b)).map { |x, y| x * share + y * (1 - share) })

def light(color)
  r, g, b = rgb(color).map { |c| (c /= 255.0) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055)**2.4 }
  0.2126 * r + 0.7152 * g + 0.0722 * b
end

def contrast(a, b)
  low, high = [light(a), light(b)].sort
  (high + 0.05) / (low + 0.05)
end

fonts.each do |font|
  font["files"].each { |f| problems << "Font #{font['name']}: assets/fonts/#{f['file']} is missing" unless File.exist?("#{root}/assets/fonts/#{f['file']}") }
end

files = Dir["#{root}/_data/themes/*.yml"].sort
ids = files.map { |f| File.basename(f, ".yml") }
%w[default_theme dark_theme print_theme].each do |key|
  next if key == "dark_theme" && !config[key]
  problems << "_config.yml: #{key} is \"#{config[key]}\", but there is no such theme" unless ids.include?(config[key])
end

files.each do |file|
  id = File.basename(file, ".yml")
  t = YAML.load_file(file)
  found = []
  found << "file name may only use a-z, 0-9 and -" unless id.match?(/\A[a-z0-9-]+\z/)
  missing = %w[name mode background text muted line accent heading_font body_font].reject { |k| t[k] }
  found << "missing: #{missing.join(', ')}" if missing.any?
  found << "mode must be light or dark" unless %w[light dark].include?(t["mode"])
  found << "style must be plain, terminal or desktop" unless [nil, "plain", "terminal", "desktop"].include?(t["style"])
  %w[heading_font body_font].each { |k| found << "#{k} \"#{t[k]}\" is not in _data/fonts.yml" unless fonts.any? { |f| f["name"] == t[k] } }
  colors = %w[background backdrop text muted line soft accent accent_end on_accent].map { |k| t[k] }.compact + Array(t["glow"])
  bad = colors.reject { |c| c.to_s.match?(/\A#\h{6}\z/) }
  found << "write colors like \"#1f3fae\", not #{bad.join(', ')}" if bad.any?
  found << "glow needs four colors" if t["glow"] && t["glow"].size != 4

  if found.empty?
    bg = t["background"]
    soft = t["soft"] || mix(bg, t["text"], 0.94)
    on = t["on_accent"] || bg
    pairs = []
    { "background" => bg, "soft" => soft }.each { |n, c| %w[text muted accent].each { |k| pairs << ["#{k} on #{n}", t[k], c] } }
    pairs << ["on_accent on accent", on, t["accent"]]
    pairs << ["on_accent on accent_end", on, t["accent_end"]] if t["accent_end"]
    (t["glow"] || []).each_with_index do |c, i|
      pairs << ["text on glow color #{i + 1}", t["text"], c]
      pairs << ["accent on glow color #{i + 1}", t["accent"], c]
      pairs << ["dates on glow color #{i + 1}", mix(t["text"], bg, 0.85), c]
    end
    scored = pairs.map { |n, a, b| [n, contrast(a, b)] }
    scored.each { |n, s| found << format("%s is hard to read (%.1f, needs 4.5)", n, s) if s < 4.5 }
    puts format("ok  %-16s lowest contrast %.1f (%s)", id, *scored.min_by(&:last).reverse) if found.empty?
  end
  problems.concat(found.map { |p| "#{id}: #{p}" })
end

abort("Problems:\n- " + problems.join("\n- ")) if problems.any?
puts "All #{files.size} themes are fine."
