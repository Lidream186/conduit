import { avatarSrc } from '@/lib/format';

export function Avatar({
  src,
  alt,
  className,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={avatarSrc(src)} alt={alt} />
  );
}

