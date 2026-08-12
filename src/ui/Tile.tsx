/**
 * ui/Tile.tsx — 牌の表示
 */
import type { Tile as TileId } from '../core/types';
import { isHonor, numOf, suitOf, tileName, tileReading } from '../core/tiles';

const HONOR_CHARS = ['東', '南', '西', '北', '白', '發', '中'];
const SUIT_CHAR: Record<string, string> = { m: '萬', p: '筒', s: '索' };
const SUIT_CLASS: Record<string, string> = { m: 'man', p: 'pin', s: 'sou' };

export function TileView(props: {
  tile: TileId;
  size?: 'md' | 'sm' | 'xs';
  onClick?: () => void;
  className?: string;
  isDora?: boolean;
}) {
  const { tile, size = 'md', onClick, className = '', isDora } = props;
  const honor = isHonor(tile);
  const classes = ['tile', size];
  if (honor) {
    classes.push('honor');
    if (tile === 31) classes.push('honor-haku');
    if (tile === 32) classes.push('honor-hatsu');
    if (tile === 33) classes.push('honor-chun');
  } else {
    classes.push(SUIT_CLASS[suitOf(tile)]);
  }
  if (onClick) classes.push('clickable');
  if (isDora) classes.push('dora-mark');
  if (className) classes.push(className);

  return (
    <div
      className={classes.join(' ')}
      onClick={onClick}
      title={`${tileName(tile)}(${tileReading(tile)})`}
      role={onClick ? 'button' : undefined}
    >
      {honor ? (
        <span className="num">{tile === 31 ? '白' : HONOR_CHARS[tile - 27]}</span>
      ) : (
        <>
          <span className="num">{numOf(tile)}</span>
          <span className="suit">{SUIT_CHAR[suitOf(tile)]}</span>
        </>
      )}
    </div>
  );
}

/** 裏向きの牌(他家の手牌) */
export function TileBack(props: { size?: 'md' | 'sm' | 'xs' }) {
  return <div className={`tile back ${props.size ?? 'sm'}`} />;
}
