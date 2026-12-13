import type { ReadingScene } from "@/components/ui/reading-morph-card";

export const projectPreviews: Record<string, { title: string; shape: string; scenes: ReadingScene[] }> = {
  "ember-and-oat-cafe-menu": {
    title: "Ember & Oat", shape: "rounded",
    scenes: [{src:"/media/ember-and-oat.webp",alt:"Ember & Oat concept mobile café menu beside a cup of coffee"}],
  },
  "rowan-supply-retail-catalogue": {
    title: "Rowan Supply", shape: "cut",
    scenes: [{src:"/media/rowan-supply.webp",alt:"Rowan Supply concept retail catalogue on a tablet with ceramics"}],
  },
  "kettle-house-cafe-identity": {
    title: "Kettle House", shape: "soft",
    scenes: [{src:"/media/kit/design.webp",alt:"Studio concept print layouts for menus and invitations"}],
  },
  "monsoon-sound-festival-posters": {
    title: "Monsoon Sound", shape: "wide",
    scenes: [
      { src: "/media/monsoon.webp", alt: "Monsoon Sound concept portrait in red light with chrome headphones" },
      { src: "/media/monsoon-campaign.webp", alt: "The violet and orange Monsoon Sound festival poster system" },
    ],
  },
  "form-studio-inquiry-site": {
    title: "Form Studio", shape: "arch",
    scenes: [
      { src: "/media/form-studio.webp", alt: "The Form Studio booking interface on a phone" },
      { src: "/media/form-film.webp", alt: "A Form Studio fashion concept portrait against concrete architecture" },
    ],
  },
};
