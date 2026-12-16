'use client';

import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useAuth } from '@/components/AuthProvider';
import { ErrorList } from '@/components/ErrorList';
import { Loading } from '@/components/Loading';
import { apiRequest, errorMessages } from '@/lib/client-api';
import { formatDraftTime } from '@/lib/format';
import type { Article } from '@/lib/types';

const DRAFT_KEY = 'conduit:draft:new';

interface Draft {
  title: string;
  description: string;
  body: string;
  tags: string[];
  savedAt: number;
}

export function EditorScreen({ slug }: { slug?: string }) {
  const { user, state } = useAuth();
  const router = useRouter();
  const editing = Boolean(slug);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    if (state === 'unauthenticated') router.replace('/login');
  }, [state, router]);

  // Restore a locally saved draft when starting a new article.
  useEffect(() => {
    if (editing || hydrated.current) return;
    hydrated.current = true;
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as Partial<Draft>;
      const hasContent =
        Boolean(draft.title) || Boolean(draft.description) || Boolean(draft.body) ||
        (Array.isArray(draft.tags) && draft.tags.length > 0);
      if (!hasContent) return;
      setTitle(draft.title ?? '');
      setDescription(draft.description ?? '');
      setBody(draft.body ?? '');
      setTags(Array.isArray(draft.tags) ? draft.tags.filter((tag) => typeof tag === 'string') : []);
      setSavedAt(typeof draft.savedAt === 'number' ? draft.savedAt : Date.now());
      setRestoredDraft(true);
    } catch {
      // A corrupted draft should never block the editor.
    }
  }, [editing]);

  // Debounced autosave for new articles.
  useEffect(() => {
    if (editing) return;
    const hasContent = Boolean(title.trim() || description.trim() || body.trim() || tags.length);
    if (!hasContent) {
      window.localStorage.removeItem(DRAFT_KEY);
      return;
    }
    const handle = window.setTimeout(() => {
      const draft: Draft = { title, description, body, tags, savedAt: Date.now() };
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      setSavedAt(draft.savedAt);
    }, 450);
    return () => window.clearTimeout(handle);
  }, [editing, title, description, body, tags]);

  useEffect(() => {
    if (state === 'loading' || !user) return;
    if (!slug) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiRequest<{ article: Article }>(`/api/articles/${encodeURIComponent(slug)}`)
      .then((data) => {
        if (cancelled) return;
        setTitle(data.article.title);
        setDescription(data.article.description);
        setBody(data.article.body ?? '');
        setTags(data.article.tagList);
      })
      .catch((error) => {
        if (!cancelled) setErrors(errorMessages(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, state, user]);

  function addTag(raw: string) {
    const next = raw.trim().replace(/^#/, '');
    if (!next) return;
    if (!tags.includes(next)) setTags((current) => [...current, next]);
    setTagInput('');
  }

  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(tagInput);
    } else if (event.key === 'Backspace' && tagInput === '' && tags.length > 0) {
      setTags((current) => current.slice(0, -1));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors([]);
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        body: body.trim(),
        tagList: tags,
      };
      const data = slug
        ? await apiRequest<{ article: Article }>(`/api/articles/${encodeURIComponent(slug)}`, {
            method: 'PUT',
            body: JSON.stringify({ article: payload }),
          })
        : await apiRequest<{ article: Article }>('/api/articles', {
            method: 'POST',
            body: JSON.stringify({ article: payload }),
          });
      window.localStorage.removeItem(DRAFT_KEY);
      router.push(`/article/${encodeURIComponent(data.article.slug)}`);
    } catch (error) {
      setErrors(errorMessages(error));
    } finally {
      setBusy(false);
    }
  }

  function discardDraft() {
    window.localStorage.removeItem(DRAFT_KEY);
    setTitle('');
    setDescription('');
    setBody('');
    setTags([]);
    setSavedAt(null);
    setRestoredDraft(false);
  }

  if (state === 'loading') return <Loading label="Opening the editor…" />;
  if (state === 'unavailable') {
    return (
      <div className="container page narrow-page">
        <div className="panel">
          <h1>Editor</h1>
          <p className="form-intro">The server is waking up. Please refresh in a moment.</p>
        </div>
      </div>
    );
  }
  if (!user) return <Loading label="Redirecting to sign in…" />;
  if (loading) return <Loading label="Loading your article…" />;

  return (
    <div className="container page editor-page">
      <div className="editor-layout">
        <div className="page-heading">
          <p className="eyebrow">{editing ? 'Revise and republish' : 'Share what you learned'}</p>
          <h1>{editing ? 'Edit article' : 'Write a new article'}</h1>
          <p className="form-intro">
            Keep it specific. A small insight written clearly is worth more than a grand
            manifesto.
          </p>
        </div>

        <div className="panel editor-panel">
          <ErrorList messages={errors} />
          {restoredDraft ? (
            <div className="draft-notice">
              <span>We restored a draft saved on this device.</span>
              <button type="button" className="link-button" onClick={discardDraft}>
                Start fresh
              </button>
            </div>
          ) : null}
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="field">
              <label htmlFor="editor-title">Title</label>
              <input
                id="editor-title"
                name="title"
                type="text"
                placeholder="A clear, honest headline"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="editor-description">Description</label>
              <input
                id="editor-description"
                name="description"
                type="text"
                placeholder="One sentence that makes a reader curious"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="editor-body">Story</label>
              <textarea
                id="editor-body"
                name="body"
                rows={14}
                placeholder="Write the post you wish you had found last week…"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                required
              />
              <span className="field-hint">Paragraphs are separated by a blank line.</span>
            </div>
            <div className="field">
              <label htmlFor="editor-tags">Tags</label>
              <div className="tag-list editor-tag-list">
                {tags.map((tag) => (
                  <span key={tag} className="tag-pill tag-default">
                    {tag}
                    <i
                      className="ion-close-round"
                      role="button"
                      tabIndex={0}
                      aria-label={`Remove tag ${tag}`}
                      onClick={() => setTags((current) => current.filter((item) => item !== tag))}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setTags((current) => current.filter((item) => item !== tag));
                        }
                      }}
                    >
                      ×
                    </i>
                  </span>
                ))}
              </div>
              <input
                id="editor-tags"
                type="text"
                placeholder="Enter tags"
                value={tagInput}
                onChange={(event) => setTagInput(event.target.value)}
                onKeyDown={handleTagKeyDown}
                onBlur={() => addTag(tagInput)}
              />
              <span className="field-hint">Press Enter after each tag. Three or four focused tags work best.</span>
            </div>
            <div className="form-actions editor-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Publishing…' : 'Publish Article'}
              </button>
              {!editing ? (
                <button type="button" className="btn btn-outline-secondary" onClick={discardDraft}>
                  Discard draft
                </button>
              ) : null}
              <span className="autosave-status" aria-live="polite">
                {!editing
                  ? savedAt
                    ? `Draft saved at ${formatDraftTime(savedAt)}`
                    : 'Drafts are saved automatically on this device'
                  : 'Changes are kept until you publish'}
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

