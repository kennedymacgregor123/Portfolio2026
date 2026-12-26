/**
 * Articles: a tab for writing, with nothing published yet. Until there is,
 * it says so plainly.
 */
export function Articles() {
  return (
    <main className="articles-empty view-in flex flex-1 items-center justify-center px-7 py-16">
      <div className="max-w-[28rem] text-center">
        <h1 className="project-title">Articles</h1>
        <p className="project-blurb mt-1.5">Nothing published yet.</p>
      </div>
    </main>
  )
}
