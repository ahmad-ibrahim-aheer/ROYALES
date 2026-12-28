/** Facts for search engines. "<" is escaped so that text from the panel cannot end the script. */
export const Facts = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
