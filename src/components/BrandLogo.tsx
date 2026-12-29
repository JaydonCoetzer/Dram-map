import { Link } from 'react-router-dom';
import type { Brand } from '../lib/brands';
import { useApp } from '../state/AppState';

/** A brand's logo. Opens its bottles, or the bottle itself when there is only one. */
export function BrandLogo({ brand: { name, logo, bottles } }: { brand: Brand }) {
  const { startSearch } = useApp();
  const only = bottles.length === 1;
  return (
    <Link
      to={only ? `/whiskies/${bottles[0].key}` : '/whiskies'}
      onClick={only ? undefined : () => startSearch({ query: name })}
      className="group flex flex-col items-center gap-2 rounded-lg py-1 text-center"
    >
      <img
        src={logo}
        alt=""
        loading="lazy"
        width="192"
        height="192"
        className="h-17 w-17 rounded-full border border-edge bg-arch object-cover transition-transform duration-150 ease-out group-active:scale-[0.97] sm:h-20 sm:w-20"
      />
      <span className="-mx-1.5 max-w-[calc(100%+0.75rem)] text-[0.8rem] leading-tight font-semibold break-words hyphens-auto sm:text-sm group-hover:underline">{name}</span>
    </Link>
  );
}
