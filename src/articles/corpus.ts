/** A built-in English article fixture for testing the fact-checking pipeline. */
export interface SampleArticle {
  id: string;
  title: string;
  description: string;
  text: string;
}

/** Curated built-in sample articles covering Supported, Refuted, Unverifiable, pronouns, duplicates, and 0-claim cases. */
export const SAMPLE_ARTICLES: readonly SampleArticle[] = [
  {
    id: "mixed-tech-science",
    title: "Mixed Tech, History & Science Claims",
    description:
      "Contains Supported facts, Refuted claims, subjective opinions to ignore, and an Unverifiable statement.",
    text: [
      "Space exploration remains the most inspiring human endeavor of the modern era.",
      "Apollo 11 landed the first humans on the Moon on July 20, 1969.",
      "In chemistry, a pure water molecule has the chemical formula H2O.",
      "Guido van Rossum first released the Python programming language in 1991, and Python is obviously the most enjoyable language ever designed.",
      "The Eiffel Tower stands in Paris, France, and opened to the public in 1889.",
      "Marie Curie is the only person to have won Nobel Prizes in both Physics and Chemistry.",
      "However, the Great Wall of China was constructed entirely in the 19th century, and Mount Everest is located in Switzerland.",
      "Historical records also falsely claim that Albert Einstein invented the telephone in 1876.",
      "Finally, on March 14, 2024, an unnamed software team in Bristol drank exactly 47 cups of espresso during a private sprint review.",
    ].join(" "),
  },
  {
    id: "pronouns-duplicates",
    title: "Pronoun Resolution & Duplicate Claim Stress Test",
    description:
      "Tests standalone pronoun resolution across sentences and deduplication of repeated facts.",
    text: [
      "Alan Turing was born in London in 1912.",
      "He studied mathematics at King's College, Cambridge, and published his landmark paper on computable numbers in 1936.",
      "During World War II, the British mathematician worked at Bletchley Park on breaking Enigma ciphers.",
      "In fact, Alan Turing was born in London in the year 1912.",
      "Turing later designed plans for the Automatic Computing Engine at the National Physical Laboratory.",
    ].join(" "),
  },
  {
    id: "pure-opinions",
    title: "Pure Opinion & Prediction Article (0 Claims)",
    description:
      "Contains only opinions, predictions, and a rhetorical question to test the 0-claim edge case.",
    text: [
      "Autumn is easily the most relaxing season of the entire year.",
      "By 2050, perhaps everyone will prefer working from quiet mountain cabins instead of crowded cities.",
      "Who wouldn't enjoy slower mornings, crisp evening air, and warmer sunsets?",
      "A great cup of coffee will always make Monday mornings feel far more bearable.",
    ].join(" "),
  },
];

/**
 * Looks up a built-in sample article by its ID (case-sensitive).
 */
export function getSampleArticle(id: string): SampleArticle | undefined {
  return SAMPLE_ARTICLES.find((article) => article.id === id);
}

/**
 * Returns the default sample article used when neither --article nor --file is passed.
 */
export function getDefaultSampleArticle(): SampleArticle {
  const first = SAMPLE_ARTICLES[0];
  if (!first) {
    throw new Error("SAMPLE_ARTICLES corpus is empty.");
  }
  return first;
}

/**
 * Returns all built-in sample articles.
 */
export function listSampleArticles(): readonly SampleArticle[] {
  return SAMPLE_ARTICLES;
}
