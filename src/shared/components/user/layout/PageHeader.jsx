// The slim title row shared by the Archive, the story page and About:
// a 28px title, a muted line beside it, and the page's own actions on the right.
// It scrolls away with the page; the menu and footer stay put.
// `inset` is for pages that already sit inside the layout's side padding, so the
// title lines up with the Archive's.
import React from 'react';

const PageHeader = ({ title, line, actions, className = '', inset = false, as: Tag = 'h1' }) => (
  <div className={`flex min-h-[60px] w-full flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2 ${inset ? 'px-0 md:px-2' : 'px-5 md:px-8'} ${className}`}>
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <Tag className="m-0 text-2xl font-extrabold leading-tight tracking-tight text-foreground md:text-[28px]">{title}</Tag>
      {line && <span className="text-sm text-muted-foreground md:text-[15px]">{line}</span>}
    </div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
  </div>
);

export default PageHeader;
