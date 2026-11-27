import { dig } from './lib/graves';

export function raiseDead(name: string): string {
  const grave = dig(name);
  return `Welcome back, ${name}. ${grave}`;
}

export function unusedChant(): string {
  return 'ashes to ashes, imports to rot';
}

export function pentagram(): string[] {
  return ['north', 'south', 'east', 'west', 'below'];
}
