// The account number in front of a billing name: "IEMI003 - EM-i.T Technologies" gives IEMI003 (empty when the name has none).
export const accountOf = (name: string): string => /^([A-Za-z0-9-]{3,24})\s+-\s+/.exec(name || "")?.[1] ?? "";
