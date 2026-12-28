import Markdown from "react-markdown";
/** Turns post text into safe page elements. HTML and scripts inside a post are never run. */
export const Post = ({ body }: { body: string }) => <div className="prose"><Markdown skipHtml disallowedElements={["img"]} components={{ h1: "h2", a: ({ href, children }) => <a href={href} rel="noopener noreferrer nofollow">{children}</a> }}>{body}</Markdown></div>;
