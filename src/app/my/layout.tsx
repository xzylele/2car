import { MyTabs } from "./my-tabs";

export default function MyLayout({ children }: LayoutProps<"/my">) {
  return (
    <>
      <MyTabs />
      {children}
    </>
  );
}
