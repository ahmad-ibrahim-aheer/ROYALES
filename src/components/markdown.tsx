import Markdown from "react-markdown";
/** Turns the text of a policy into safe page elements. HTML and scripts inside it are never run. */
export const Post = ({ body }: { body: string }) => <div className="prose"><Markdown skipHtml disallowedElements={["img"]} components={{ h1: "h2", a: ({ href, children }) => <a href={href} rel="noopener noreferrer nofollow">{children}</a> }}>{body}</Markdown></div>;
