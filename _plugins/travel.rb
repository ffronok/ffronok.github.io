# Checks and prepares the trips in _data/travel.yml.
# - The live site leaves out examples ("sample: true"). With no trips left, it has no Travel page or menu entry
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

  def check(trip, number, site)
    stop "entry #{number} should start with \"- city:\"" unless trip.is_a?(Hash)
    trip["country"] = "NO" if trip["country"] == false # plain NO means "no" in this kind of file
    name = "\"#{trip['city'] || "entry #{number}"}\""
    missing = %w[city country year lat lon text].select { |field| trip[field].to_s.strip.empty? }
    stop "#{name} has no #{missing.join(', ')}" if missing.any?

    code = trip["country"].to_s.upcase
    trip["country"] = code
    trip["country_name"] = site.data["countries"][code] ||
                           stop("#{name} has the country \"#{code}\", which I don't know. Use a code from _data/countries.yml")
    stop "#{name} needs a year such as 2024" unless trip["year"].is_a?(Integer) && trip["year"] > 1900
    stop "#{name} is in the future (#{trip['year']}). Add it after the trip" if trip["year"] > Time.now.year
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
    samples, trips = trips.partition { |trip| trip["sample"] }
    unused = samples.map { |trip| trip["photo"] } - trips.map { |trip| trip["photo"] }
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
