<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

<!-- The /admin area is a layout: src/routes/admin.tsx only renders the sidebar shell
     (AppSidebar + SidebarTrigger + <Outlet/>), and the orders dashboard lives in
     src/routes/admin.index.tsx. Add new admin sections as src/routes/admin.<section>.tsx so every
     section keeps the same navigation. Why: one nav shell across the panel, and the sidebar never
     leaks into printed documents (print rules in src/styles.css hide it). -->
