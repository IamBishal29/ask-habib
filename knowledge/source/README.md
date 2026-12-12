# knowledge/source

Put your raw CVs and project notes here (PDF, DOCX, MD). This folder is git-ignored:
nothing in it except this README is ever committed.

The ingest script reads these files once and writes draft, structured files into
`knowledge/`. You review and correct those drafts; only the reviewed files are used by
the chatbot.

Remove national ID and salary information before or during review. The ingest step also
drops them.
