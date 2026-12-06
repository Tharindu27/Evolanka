import { initialsOf } from "./social-utils";

export default function AuthorAvatar({ author, size = 40 }: { author: { name: string; avatar?: string | null }; size?: number }) {
  const style = { width: size, height: size };
  return author.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={author.avatar} alt="" style={style} className="shrink-0 rounded-full object-cover" />
  ) : (
    <span
      aria-hidden="true"
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-white"
    >
      {initialsOf(author.name)}
    </span>
  );
}
