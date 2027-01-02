// Homepage Creepy Tech cards: Optical Glass (dark theme) and Night Desk (light theme).
import { CarouselControls, useCarousel } from "@/components/controls/Carousel";
import { cn } from "@/lib/utils";
import { plainTextExcerpt } from "@/lib/plainTextExcerpt";
import { artChoices, type ArtOverrides, type ArtPost } from "@/lib/creepyArt";
import { CreepyArt } from "./CreepyArt";

interface Props<T> {
  posts: T[];
  overrides: ArtOverrides;
  onOpen: (post: T) => void;
  /** The reader is open. */
  open: boolean;
}

export function CreepyCarousel<T extends ArtPost & { emoji: string; content: string }>({ posts, overrides, onOpen, open }: Props<T>) {
  const carousel = useCarousel({ ids: posts.map((p) => p.id), dwell: 12_000, glide: 600, open });
  const { n, pos, paused, rootProps, viewProps } = carousel;
  return (
    <div {...rootProps} className={cn("ctCarousel", paused && "ctPaused")} aria-label="Creepy Tech articles">
      <div className="ctView" {...viewProps}>
        {posts.map((post, i) => {
          const offset = (i - pos + n) % n;
          // Four cards can show at once, so the last one only waits on the left when there are more.
          const slot = offset === n - 1 && n > 4 ? -1 : offset;
          return (
            <article key={post.id} className="ctCard ctSlide" data-slot={slot} style={{ "--slot": slot } as React.CSSProperties}>
              <CreepyArt choices={artChoices(post, overrides)} emoji={post.emoji} />
              <span className="ctTopic">{post.category}</span>
              <h3><button type="button" aria-haspopup="dialog" onClick={(e) => { if (carousel.tapped(e)) onOpen(post); }}>{post.title}</button></h3>
              <p>{plainTextExcerpt(post.content, 320)}</p>
            </article>
          );
        })}
      </div>
      <CarouselControls carousel={carousel} skin="tk-creepy" counter={<b>{pos + 1} / {n}</b>} />
    </div>
  );
}
