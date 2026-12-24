# Checks and prepares the trips in _data/travel.yml.
# - A trip needs a city, country and year. Its position comes from tools/cities.tsv
# - The live site leaves out drafts ("draft: true"). With no trips left, it has no Travel page or menu entry
# - A mistake in a trip, or a photo that still says where it was taken, stops the build with a message

module Travel
  PHOTOS = %w[.jpg .jpeg .png .webp].freeze

  module_function

  def stop(message)
    raise Jekyll::Errors::FatalException, "Travel: #{message}"
  end

  # Phones store the exact place in the photo file, either as Exif or as XMP text
  def located?(path)
    bytes = File.binread(path)
    return true if bytes.match?(/GPSL(?:atitude|ongitude)/n)

    bytes.enum_for(:scan, /II\*\0|MM\0\*/n).any? do
      start = Regexp.last_match.begin(0)
      short, long = bytes[start, 2] == "II" ? %w[v V] : %w[n N]
      list = start + bytes[start + 4, 4].to_s.unpack1(long).to_i
      count = bytes[list, 2].to_s.unpack1(short).to_i
      count.between?(1, 200) && (0...count).any? { |i| bytes[list + 2 + i * 12, 2].to_s.unpack1(short) == 0x8825 }
    end
  end

  # The same text for "Felsőörs", "felsoors" and "FELSOORS"
  def plain(name)
    name.to_s.unicode_normalize(:nfd).gsub(/\p{Mn}/, "").downcase(:fold).gsub(/[^\p{L}\p{N}]+/, " ").strip
  end

  # The cities of one country, largest first
  def cities(code, site)
    (@cities ||= {})[code] ||=
      File.foreach(File.join(site.source, "tools/cities.tsv"), encoding: "UTF-8")
          .select { |line| line.start_with?("#{code}\t") }
          .map { |line| line.split("\t").then { |_, city, lat, lon| [plain(city), city, lat.to_f, lon.to_f] } }
  end

  # Finds "Frankfurt" as "Frankfurt am Main" too
  def locate(trip, name, site)
    list = cities(trip["country"], site)
    wanted = plain(trip["city"])
    found = list.find { |key,| key == wanted } || list.find { |key,| key.start_with?("#{wanted} ") }
    if found
      trip["lat"], trip["lon"] = found[2..3]
      return
    end

    keys = DidYouMean::SpellChecker.new(dictionary: list.map(&:first)).correct(wanted).first(3)
    similar = keys.map { |key| list.find { |other,| other == key }[1] }
    stop "I can't find #{name} in #{trip['country_name']}. " +
         (similar.any? ? "Did you mean #{similar.join(' or ')}? If not, add" : "Check the spelling, or add") +
         " its position with lat and lon (see README.md)"
  end

  # A country can be a code or a name
  def country_code(value, site)
    return value.to_s.upcase if site.data["countries"].key?(value.to_s.upcase)

    site.data["countries"].find { |_, country| plain(country) == plain(value) }&.first
  end

  def check(trip, number, site)
    stop "entry #{number} should start with \"- city:\"" unless trip.is_a?(Hash)
    trip["country"] = "NO" if trip["country"] == false # plain NO means "no" in this kind of file
    name = "\"#{trip['city'] || "entry #{number}"}\""
    missing = %w[city country year].select { |field| trip[field].to_s.strip.empty? }
    stop "#{name} has no #{missing.join(', ')}" if missing.any?

    code = country_code(trip["country"], site) ||
           stop("#{name} has the country \"#{trip['country']}\", which I don't know. Use a name or code from _data/countries.yml")
    trip["country"] = code
    trip["country_name"] = site.data["countries"][code]
    stop "#{name} needs a year such as 2024" unless trip["year"].is_a?(Integer) && trip["year"] > 1900
    stop "#{name} is in the future (#{trip['year']}). Add it after the trip" if trip["year"] > Time.now.year
    given = %w[lat lon].reject { |field| trip[field].to_s.strip.empty? }
    stop "#{name} has only #{given.first}. Add both lat and lon, or neither" if given.one?
    locate(trip, name, site) if given.empty?
    { "lat" => 85, "lon" => 180 }.each do |field, limit|
      stop "#{name} needs a number for #{field}, from -#{limit} to #{limit}" unless trip[field].is_a?(Numeric) && trip[field].abs <= limit
    end
    return unless trip["photo"]

    stop "#{name} uses the photo #{trip['photo']}, which isn't in assets/travel/" unless
      File.file?(File.join(site.source, "assets/travel", File.basename(trip["photo"].to_s)))
  end
end

Jekyll::Hooks.register :site, :post_read do |site|
  Dir[File.join(site.source, "assets/travel/*")].each do |path|
    next unless Travel::PHOTOS.include?(File.extname(path).downcase) && Travel.located?(path)

    Travel.stop "the photo #{File.basename(path)} still says where it was taken. Remove its location first (see README.md)"
  end

  trips = site.data["travel"] || []
  trips.each.with_index(1) { |trip, number| Travel.check(trip, number, site) }

  if Jekyll.env == "production"
    drafts, trips = trips.partition { |trip| trip["draft"] }
    unused = drafts.map { |trip| trip["photo"] } - trips.map { |trip| trip["photo"] }
    site.static_files.reject! { |file| file.relative_path.start_with?("/assets/travel/") && unused.include?(file.name) }
  end

  # Newest year first. Within a year, the order in the file counts
  site.data["travel"] = trips.each_with_index.sort_by { |trip, i| [-trip["year"], i] }.map(&:first)

  if trips.empty?
    site.pages.reject! { |page| page.url == "/travel/" }
    site.static_files.reject! { |file| file.relative_path.start_with?("/assets/travel/") || file.name == "travel-map.js" }
    site.data["navigation"].reject! { |item| item["url"] == "/travel/" }
  end
end
