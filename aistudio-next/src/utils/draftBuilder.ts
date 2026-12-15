export type FormatOption = '1' | '2' | '3' | '4';
export type TitleOption = 'Mr.' | 'Ms.';

export interface DraftBuildParams {
  format: FormatOption;
  title: TitleOption;
  customerName: string;
  phone: string;
  query: string;
  includeSolution: boolean;
  solutionText: string;
  aiSteps: string;
  includeHelp: boolean;
  helpLink: string;
}

export function helpText(formatNum: number): string {
  return formatNum === 3
    ? 'For any further you can refer the help article which can be accessed below by clicking on the link:'
    : 'For any further you can refer the help article by';
}

export function cleanName(raw: string): string {
  let n = raw.trim();
  while (/^(mr\.?|mrs\.?|ms\.?|miss)\s+/i.test(n)) {
    n = n.replace(/^(mr\.?|mrs\.?|ms\.?|miss)\s+/i, '');
  }
  n = n.replace(/\s+(sir|madam|ma['’]?am)\s*$/i, '').trim();
  return n;
}

export function getWho(
  format: FormatOption,
  title: TitleOption,
  customerName: string
): string {
  const n = cleanName(customerName);
  if (!n) {
    return format === '4' ? 'Customer' : 'Sir/Ma’am';
  }
  return `${title} ${n}`;
}

export function formatNumbers(raw: string): string {
  const parts = raw
    .split(/,|\/|&|;|\||\n|\band\b/i)
    .map((x) => x.replace(/[“”"']/g, '').trim())
    .filter(Boolean);
  return parts.map((x) => `“${x}”`).join(' & ');
}

export function safeText(s: string): string {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c] ?? c
  );
}

export function makeSolution(
  includeSolution: boolean,
  solutionText: string,
  aiSteps: string
): string {
  if (!includeSolution) return '';
  if (solutionText.trim()) {
    return `Please find the solution below:\n\n${solutionText}`;
  }
  if (aiSteps.trim()) {
    return `Meanwhile, please try the steps below:\n\n${aiSteps}`;
  }
  return '';
}

export function buildDraftHtml(params: DraftBuildParams): string {
  const f = Number(params.format);
  const who = getWho(params.format, params.title, params.customerName);
  const nums = formatNumbers(params.phone);
  const sol = makeSolution(
    params.includeSolution,
    params.solutionText,
    params.aiSteps
  );
  const help = params.includeHelp
    ? `${helpText(f)} __HELP_LINK__`
    : '';
  const q = params.query;

  let parts: string[] = [];

  if (f === 1) {
    parts = [
      `Dear ${who},`,
      `Greetings from Tally solutions!!!`,
      `This is with reference to your mail. We tried reaching you on your contact number ${nums} regarding ${q} but were unable to get through to you.`,
      sol,
      `Please let us know your convenient contact date and time as we would like to connect with you to check with your query.`,
      help,
      `Also, let us know if any other contact number to reach you.`,
      `For any further clarification, please feel free to revert.`,
    ];
  } else if (f === 2) {
    parts = [
      `Dear ${who},`,
      `Greetings from Tally !!!`,
      `This is with reference to our subsequent telephonic conversation had on ${nums} regarding ${q}.`,
      `As you confirmed us that you’re not available to discuss on the query as of now. Therefore, we suggest you to revert on the same mail whenever you’re available in front of system so that we can do the needful.`,
      sol,
      help,
      `Please let us know your convenient contact date and time as well.`,
    ];
  } else if (f === 3) {
    parts = [
      `Dear ${who},`,
      `Greetings from Tally !!!`,
      `This is with reference to our subsequent telephonic conversation had on ${nums} regarding ${q}.`,
      `We would like to inform you that we need to discuss more on the query. Kindly revert back to the same e-mail whenever you are in front of the system. On the receipt of the same, we will do the needful.`,
      sol,
      help,
    ];
  } else if (f === 4) {
    parts = [
      `Dear ${who},`,
      `This is with reference to your email and our subsequent telephonic conversation regarding ${q}.`,
      `We kindly request you to share your contact details and a convenient time to reach you so that our support team can get in touch with you and assist in resolving the issue.`,
      sol,
      help,
    ];
  }

  const filtered = parts.filter(Boolean);
  let text = filtered.map(safeText).join('\n\n');

  if (params.includeHelp && params.helpLink.trim()) {
    text = text.replace(
      '__HELP_LINK__',
      `<a href="${safeText(params.helpLink.trim())}" target="_blank" rel="noopener">Click here</a>`
    );
  }

  return text;
}
