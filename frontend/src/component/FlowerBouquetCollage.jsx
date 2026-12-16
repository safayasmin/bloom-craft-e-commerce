const images = [
  { src: "/images/collage1.webp", alt: "Velvet crimson garden roses wrapped in charcoal paper with gold ribbon" },
  { src: "/images/collage3.webp", alt: "Handmade dusty rose and cream crochet flower bouquet in linen wrap" },
  { src: "/images/collage2.webp", alt: "Blush peonies and ivory ranunculus bouquet tied with champagne satin ribbon" },
  { src: "/images/collage7.webp", alt: "Artisan golden crocheted sunflower and lilac lavender bouquet" },
  { src: "/images/collage5.webp", alt: "Cascading white phalaenopsis orchids and ivory garden roses bouquet" },
  { src: "/images/collage9.webp", alt: "Pastel lilac delphiniums, mauve sweet peas, and blush spray rose bouquet" },
  { src: "/images/collage6.webp", alt: "Soft sky-blue hydrangeas and white lisianthus bouquet with slate ribbon" },
  { src: "/images/collage4.webp", alt: "Golden sunflowers and English lavender arrangement in dark ceramic vase" },
  { src: "/images/collage8.webp", alt: "Honey-champagne and apricot English roses with chamomile in amber glass" },
  { src: "/images/collage10.webp", alt: "Cream dahlias, terracotta roses, and burgundy berries tied in black velvet" },
];

export default function FlowerBouquetCollage() {
  return (
    <section className="relative w-full h-[85vh] min-h-[580px] max-h-[850px] pt-12 md:pt-16 bg-gradient-to-r from-[#050505] via-[#0d0906] to-[#17110c] flex items-center justify-center overflow-hidden">
      
      <div className="absolute text-center z-40 pointer-events-none px-4">
        <h1
          className="text-4xl sm:text-5xl md:text-7xl font-bold text-white tracking-[6px] sm:tracking-[10px]"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          FLOWER BOUQUET
        </h1>

        <p className="mt-3 text-[#c9a66b] text-xs sm:text-sm tracking-[4px] sm:tracking-[8px] uppercase">
          Handmade Bouquet Collection
        </p>
      </div>

      <div
        className="relative collage-cylinder w-[160px] h-[230px] sm:w-[190px] sm:h-[270px] md:w-[210px] md:h-[300px]"
        style={{
          transformStyle: "preserve-3d",
          animation: "rotate 25s linear infinite",
        }}
      >
        {images.map((item, index) => (
          <span
            key={index}
            className="absolute inset-0 collage-item"
            style={{
              transformStyle: "preserve-3d",
              transform: `rotateY(${index * (360 / images.length)}deg) translateZ(var(--tz, 500px))`,
            }}
          >
            <img
              src={item.src}
              alt={item.alt}
              width="210"
              height="300"
              loading={index < 2 ? "eager" : "lazy"}
              fetchpriority={index === 0 ? "high" : "auto"}
              decoding={index === 0 ? "sync" : "async"}
              className="
               w-full h-full object-cover
               rounded-[30px] sm:rounded-[40px]
               border border-[#d4af37]/40
               shadow-[0_0_20px_rgba(212,175,55,0.15)]
               transition-all duration-500
               hover:scale-110
               hover:border-[#d4af37]
               hover:shadow-[0_0_35px_rgba(212,175,55,0.45)]"
            />
          </span>
        ))}
      </div>

      <style>
        {`
          :root {
            --tz: 280px;
          }
          @media (min-width: 640px) {
            :root {
              --tz: 390px;
            }
          }
          @media (min-width: 1024px) {
            :root {
              --tz: 520px;
            }
          }
          @keyframes rotate {
            from {
              transform: perspective(1200px) rotateY(0deg);
            }
            to {
              transform: perspective(1200px) rotateY(360deg);
            }
          }
        `}
      </style>
    </section>
  );
}