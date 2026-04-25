const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const BLUE = '\x1b[34m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

export const logger = {
  header(title: string) {
    console.log('');
    console.log(`${BLUE}  ╔══════════════════════════════════════════╗${RESET}`);
    console.log(`${BLUE}  ║  ${title.padEnd(39)}║${RESET}`);
    console.log(`${BLUE}  ╚══════════════════════════════════════════╝${RESET}`);
    console.log('');
  },

  info(msg: string) {
    console.log(`  ${BLUE}ℹ${RESET} ${msg}`);
  },

  success(msg: string) {
    console.log(`  ${GREEN}✓${RESET} ${msg}`);
  },

  warning(msg: string) {
    console.log(`  ${YELLOW}⚠${RESET} ${msg}`);
  },

  error(msg: string) {
    console.log(`  ${RED}✗${RESET} ${msg}`);
  },

  step(msg: string) {
    console.log(`  ${YELLOW}→${RESET} ${msg}`);
  },

  dim(msg: string) {
    console.log(`  ${DIM}${msg}${RESET}`);
  },

  keyValue(key: string, value: string) {
    console.log(`  ${DIM}${key}:${RESET} ${value}`);
  },

  summary(counts: Record<string, number>) {
    console.log('');
    console.log(`  ${DIM}── Registros ──${RESET}`);
    for (const [table, count] of Object.entries(counts)) {
      const color = count > 0 ? GREEN : DIM;
      console.log(`  ${color}${table.padEnd(25)}${count}${RESET}`);
    }
    console.log('');
  },
};
