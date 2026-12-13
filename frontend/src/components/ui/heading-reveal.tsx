import { DiaText } from "./dia-text";

const colors = ["#a182ba", "#d59b72", "#badc43", "#c8d8f0", "#597ea9"];

export function HeadingReveal({ text, accent = false, delay = 0 }: { text: string; accent?: boolean; delay?: number }) {
  return <DiaText text={text} colors={colors} textColor={accent ? "#49633e" : "#24372d"} duration={1.8} delay={delay} />;
}
