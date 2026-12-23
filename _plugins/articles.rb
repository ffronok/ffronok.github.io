# Prepares articles for the page layout, so the files in _posts/ can stay plain Markdown.
# - page.headings: the contents list
# - page.comments: the comment box, so it can sit below the article's links
# - long code can be scrolled with the keyboard
# - pictures load when needed, keep their space and open full size

COMMENTS = %r{<script src="https://giscus\.app/client\.js".*?</script>}m

def png_size(path)
  return unless File.file?(path)

  head = File.binread(path, 24)
  head[16, 8].unpack("NN") if head.start_with?("\x89PNG".b)
end

Jekyll::Hooks.register :posts, :post_convert do |post|
  post.content = post.content.sub(COMMENTS) do |box|
    post.data["comments"] = box
    ""
  end

  post.data["headings"] = post.content.scan(%r{<h2 id="([^"]+)">(.*?)</h2>}m).map do |id, text|
    { "id" => id, "text" => text.gsub(/<[^>]+>/, "") }
  end

  post.content = post.content.gsub('<pre class="highlight">', '<pre class="highlight" tabindex="0">')

  number = 0
  post.content = post.content.gsub(/<img src="([^"]+)"([^>]*)>/) do
    src, rest = Regexp.last_match.captures
    number += 1
    width, height = png_size(File.join(post.site.source, File.expand_path(src, "/")))
    size = width ? %( width="#{width}" height="#{height}") : ""
    %(<a class="picture" href="#{src}" aria-label="Open picture #{number} full size"><img loading="lazy" src="#{src}"#{size}#{rest}></a>)
  end
end
