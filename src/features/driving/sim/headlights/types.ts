export const Beam = { Off: "off", Low: "low", High: "high" } as const;

export type Beam = (typeof Beam)[keyof typeof Beam];
