import type { BeltRank, TechniqueCategory } from '@/lib/types'

export const BELT_CURRICULUM: Record<BeltRank, { category: TechniqueCategory; techniques: string[] }[]> = {
  white: [
    { category: 'guard', techniques: ['Closed Guard', 'Half Guard'] },
    { category: 'escapes', techniques: ['Mount Escape', 'Side Control Escape', 'Back Escape'] },
    { category: 'submissions', techniques: ['Armbar', 'Triangle', 'Rear Naked Choke', 'Americana'] },
    { category: 'takedowns', techniques: ['Double Leg', 'Pull Guard'] },
    { category: 'positions', techniques: ['Mount', 'Side Control', 'Back Control'] },
    { category: 'sweeps', techniques: ['Scissor Sweep', 'Hip Bump'] },
    { category: 'passes', techniques: ['Toreando', 'Knee Slice'] },
    { category: 'transitions', techniques: ['Shrimping', 'Technical Stand Up'] },
  ],
  blue: [
    { category: 'guard', techniques: ['Open Guard', 'Butterfly Guard', 'De La Riva'] },
    { category: 'passes', techniques: ['Over-Under', 'Leg Drag', 'Stack Pass'] },
    { category: 'sweeps', techniques: ['Flower Sweep', 'Butterfly Sweep', 'Pendulum Sweep'] },
    { category: 'submissions', techniques: ['Kimura', 'Guillotine', 'Omoplata', 'Ezekiel'] },
    { category: 'takedowns', techniques: ['Single Leg', 'Arm Drag', 'Snap Down'] },
    { category: 'escapes', techniques: ['Turtle Recovery', 'Submission Defense'] },
    { category: 'transitions', techniques: ['Granby Roll', 'Re-Guard', 'Wrestling Up'] },
  ],
  purple: [
    { category: 'guard', techniques: ['Spider Guard', 'Lasso Guard', 'X-Guard'] },
    { category: 'passes', techniques: ['Long Step', 'Smash Pass', 'X-Pass'] },
    { category: 'sweeps', techniques: ['Berimbolo', 'Waiter Sweep', 'Lumberjack Sweep'] },
    { category: 'submissions', techniques: ['Darce Choke', 'Anaconda Choke', 'North-South Choke', 'Leg Locks'] },
    { category: 'takedowns', techniques: ['Osoto Gari', 'Seoi Nage', 'Ankle Pick'] },
    { category: 'transitions', techniques: ['Inversions', 'Berimbolo Entry', 'Leg Drag Transition'] },
  ],
  brown: [
    { category: 'guard', techniques: ['Reverse De La Riva', 'Rubber Guard'] },
    { category: 'positions', techniques: ['Knee on Belly', 'North-South', 'Half Guard Top', 'Turtle Top', 'Closed Guard Top'] },
    { category: 'escapes', techniques: ['Leg Lock Defense'] },
  ],
  black: [],
}

export const BELT_ORDER: BeltRank[] = ['white', 'blue', 'purple', 'brown', 'black']

export const BELT_LABELS: Record<BeltRank, string> = {
  white: 'White Belt',
  blue: 'Blue Belt',
  purple: 'Purple Belt',
  brown: 'Brown Belt',
  black: 'Black Belt',
}

export const BELT_HEX: Record<BeltRank, string> = {
  white: '#F5F5F5',
  blue: '#1565C0',
  purple: '#7B1FA2',
  brown: '#5D4037',
  black: '#212121',
}
