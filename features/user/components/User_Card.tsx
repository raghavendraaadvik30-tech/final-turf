import Link from "next/link";

type Props = { title: string; text: string; href: string };

export default function User_Card({ title, text, href }: Props) {
  return (
    <Link href={href} className="user-card">
      <h3>{title}</h3>
      <p>{text}</p>
    </Link>
  );
}
