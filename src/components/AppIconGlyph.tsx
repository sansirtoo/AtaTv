import {
  Camera,
  Clapperboard,
  Compass,
  Film,
  Folder,
  Gamepad2,
  Globe,
  HardDrive,
  Headphones,
  Monitor,
  Music,
  Play,
  Radio,
  Sparkles,
  Tv,
  Youtube,
} from 'lucide-react';

export const APP_ICON_KEYS = [
  { key: 'tv', label: 'TV' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'film', label: 'Cinema' },
  { key: 'play', label: 'Play' },
  { key: 'clapperboard', label: 'Streaming' },
  { key: 'hard-drive', label: 'Drive' },
  { key: 'music', label: 'Music' },
  { key: 'headphones', label: 'Audio' },
  { key: 'gamepad', label: 'Gaming' },
  { key: 'globe', label: 'Browser' },
  { key: 'radio', label: 'Live' },
  { key: 'monitor', label: 'Display' },
  { key: 'folder', label: 'Files' },
  { key: 'camera', label: 'Photos' },
  { key: 'compass', label: 'Explore' },
  { key: 'sparkles', label: 'Ambient' },
] as const;

export function AppIconGlyph({
  iconKey,
  className = 'w-6 h-6',
  color,
}: {
  iconKey: string;
  className?: string;
  color?: string;
}) {
  const style = color ? { color } : undefined;
  switch (iconKey) {
    case 'youtube':
      return <Youtube className={className} style={style} strokeWidth={1.6} />;
    case 'film':
      return <Film className={className} style={style} strokeWidth={1.6} />;
    case 'play':
      return <Play className={className} style={style} strokeWidth={1.6} />;
    case 'clapperboard':
      return <Clapperboard className={className} style={style} strokeWidth={1.6} />;
    case 'hard-drive':
      return <HardDrive className={className} style={style} strokeWidth={1.6} />;
    case 'music':
      return <Music className={className} style={style} strokeWidth={1.6} />;
    case 'headphones':
      return <Headphones className={className} style={style} strokeWidth={1.6} />;
    case 'gamepad':
      return <Gamepad2 className={className} style={style} strokeWidth={1.6} />;
    case 'globe':
      return <Globe className={className} style={style} strokeWidth={1.6} />;
    case 'radio':
      return <Radio className={className} style={style} strokeWidth={1.6} />;
    case 'monitor':
      return <Monitor className={className} style={style} strokeWidth={1.6} />;
    case 'folder':
      return <Folder className={className} style={style} strokeWidth={1.6} />;
    case 'camera':
      return <Camera className={className} style={style} strokeWidth={1.6} />;
    case 'compass':
      return <Compass className={className} style={style} strokeWidth={1.6} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} strokeWidth={1.6} />;
    default:
      return <Tv className={className} style={style} strokeWidth={1.6} />;
  }
}
