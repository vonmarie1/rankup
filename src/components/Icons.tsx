import type { AgentId } from '../types/rankup';

interface IconProps {
  size?: number;
}

const strokeProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
};

export function IconRankupMark({ size = 20 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polyline points="4,17 12,9 20,17" />
      <polyline points="4,11 12,3 20,11" />
      <line x1="8" y1="21" x2="16" y2="21" />
    </svg>
  );
}

export function IconTarget({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polygon points="12,3 21,12 12,21 3,12" />
      <line x1="12" y1="1" x2="12" y2="6" />
      <line x1="12" y1="18" x2="12" y2="23" />
      <line x1="1" y1="12" x2="6" y2="12" />
      <line x1="18" y1="12" x2="23" y2="12" />
      <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSquad({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polygon points="12,3 17,7 12,11 7,7" />
      <polyline points="4,19 8,14 16,14 20,19" />
      <line x1="2" y1="11" x2="5" y2="11" />
      <line x1="19" y1="11" x2="22" y2="11" />
    </svg>
  );
}

export function IconRank({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polyline points="5,19 12,12 19,19" />
      <polyline points="5,13 12,6 19,13" />
      <line x1="12" y1="3" x2="12" y2="3.5" />
    </svg>
  );
}

export function IconComms({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polygon points="3,4 21,4 21,16 11,16 6,21 6,16 3,16" />
      <line x1="8" y1="9" x2="16" y2="9" />
      <line x1="8" y1="12.5" x2="13" y2="12.5" />
    </svg>
  );
}

export function IconLog({ size = 16 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <rect x="3" y="4" width="18" height="16" />
      <polyline points="7,9 10,12 7,15" />
      <line x1="12" y1="15" x2="17" y2="15" />
    </svg>
  );
}

export function IconLock({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <rect x="4" y="11" width="16" height="10" />
      <polyline points="8,11 8,6 12,3 16,6 16,11" />
      <line x1="12" y1="15" x2="12" y2="17" />
    </svg>
  );
}

export function IconShield({ size = 15 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polygon points="12,2 20,6 18,16 12,22 6,16 4,6" />
      <line x1="12" y1="7" x2="12" y2="16" />
    </svg>
  );
}

export function IconCheck({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polyline points="4,13 9,18 20,6" />
    </svg>
  );
}

export function IconClose({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <line x1="5" y1="5" x2="19" y2="19" />
      <line x1="19" y1="5" x2="5" y2="19" />
    </svg>
  );
}

export function IconPing({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polyline points="4,12 12,4 20,12" />
      <line x1="12" y1="4" x2="12" y2="20" />
    </svg>
  );
}

export function IconHalt({ size = 14 }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
      <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
      <line x1="9" y1="9" x2="9" y2="15" />
      <line x1="15" y1="9" x2="15" y2="15" />
    </svg>
  );
}

export function AgentGlyph({ agentId, size = 18 }: { agentId: AgentId; size?: number }) {
  switch (agentId) {
    case 'scout':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <polygon points="12,3 21,12 12,21 3,12" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      );
    case 'sentinel':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <polygon points="12,2 20,6 19,16 12,22 5,16 4,6" />
          <polyline points="8,12 11,15 16,9" />
        </svg>
      );
    case 'support':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <rect x="4" y="4" width="16" height="16" />
          <line x1="12" y1="8" x2="12" y2="16" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      );
    case 'checker':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <rect x="4" y="3" width="16" height="18" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <polyline points="8,14 11,17 16,12" />
        </svg>
      );
    case 'anchor':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="7" y1="8" x2="17" y2="8" />
          <polyline points="5,15 12,20 19,15" />
        </svg>
      );
    case 'entry':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <polyline points="4,6 12,12 4,18" />
          <polyline points="12,6 20,12 12,18" />
        </svg>
      );
    case 'intel':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <polygon points="3,12 12,5 21,12 12,19" />
          <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'squad_leader':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...strokeProps}>
          <polyline points="4,18 12,10 20,18" />
          <polyline points="4,12 12,4 20,12" />
          <line x1="6" y1="21" x2="18" y2="21" />
        </svg>
      );
  }
}
