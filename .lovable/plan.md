Das ist ein sehr großes Feature. Ich baue es in einem ersten, soliden MVP-Schritt – kein Halbfertig-Mix, sondern ein in sich geschlossenes System, auf dem wir später Voice, Moderation Tools, Invite-Links etc. aufsetzen können.

## Scope für diesen ersten Schritt

**Drin (V1):**
- Neue Tab-Kategorie „Chat" in der Bottom-Nav
- Chat-Startseite mit Suche + Tabs: Global / Private / Groups
- Global Chat (alle eingeloggten User)
- Private Chats (1:1, via User-Suche starten)
- Group Chats: erstellen (Name, Bild, Beschreibung, Public/Private/Invite-Only), beitreten, schreiben
- Rollen: Owner / Admin / Moderator / Member
- Owner/Admin können Nachrichten löschen, Member kicken/bannen, Rollen vergeben
- Invite-Codes für Gruppen (einmalig / unbegrenzt / mit Ablaufdatum)
- Realtime über Supabase Realtime (Nachrichten + Online-Presence + Typing-Indicator)
- Bilder senden (Supabase Storage Bucket)
- Antworten auf Nachrichten, Emoji-Picker, Nachricht kopieren/löschen
- Read-Status (gelesen/ungelesen, Badge für ungelesen)
- Dark, glassy, iMessage-artiges Design – smooth slide-in Animationen
- Push-/In-App-Toast bei neuer Nachricht wenn Chat nicht offen

**Bewusst auf später verschoben (V2), sonst wird's instabil:**
- Voice Messages (Aufnahme, Waveform, Slide-to-cancel)
- Spam-Detection / Auto-Moderation
- Report-Button + Block-User Backend
- Slowmode
- Angepinnte Nachrichten, Media-Bereich, Trending
- Echte native iOS Push (Browser-Notifications nur)
- Voice-Aufnahme-Indicator

So bleibt V1 in einem Schritt baubar und stabil. Sag mir nach V1 einfach, was als nächstes dran soll.

## Datenbank (neue Tabellen)

```text
profiles               (bereits da, ergänzen: username, is_online, last_seen)
conversations          (id, type: 'dm'|'global'|'group', name, image_url, description,
                        visibility: 'public'|'private'|'invite_only', owner_id, created_at)
conversation_members   (conversation_id, user_id, role: 'owner'|'admin'|'mod'|'member',
                        joined_at, last_read_at, muted_until)
messages               (id, conversation_id, sender_id, content, image_url,
                        reply_to_id, deleted_at, created_at)
group_invites          (id, conversation_id, code, max_uses, uses, expires_at, created_by)
user_blocks            (blocker_id, blocked_id)
```

Plus:
- 1 globale Conversation row (`type='global'`) wird per Seed angelegt
- RLS pro Tabelle: User sieht/schreibt nur in Conversations, in denen er Member ist
- SECURITY DEFINER Helpers `is_member(conv, user)` und `is_admin(conv, user)` gegen RLS-Rekursion
- Storage Bucket `chat-media` (öffentlich, signed paths pro User)
- Realtime publication für `messages`, `conversation_members`, `profiles`

## Routes (TanStack)

- `src/routes/_authenticated/chat.tsx` – Startseite mit Tabs + Suche
- `src/routes/_authenticated/chat.$conversationId.tsx` – Chatfenster
- `src/routes/_authenticated/chat.new.tsx` – User-Suche für neuen DM
- `src/routes/_authenticated/chat.groups.new.tsx` – Create-Group Flow (4 Schritte)
- `src/routes/_authenticated/chat.groups.$id.settings.tsx` – Gruppen-Settings (Member-Liste, Rollen, Invite-Codes)
- `src/routes/_authenticated/chat.invite.$code.tsx` – Invite-Code öffnen → Join

Bottom-Nav bekommt neuen Eintrag „Chat" mit Unread-Badge.

## Technik

- Realtime: ein `useConversationMessages(convId)` Hook subscribed `postgres_changes` auf `messages WHERE conversation_id=eq.X` + lädt initial via TanStack Query
- Presence: pro User ein Channel `presence:global` (Online-Status), pro Chat ein `presence:conv:<id>` (Typing)
- Bilder: Upload in `chat-media/<user_id>/<uuid>.jpg`, URL in `messages.image_url`
- Free-User Limit: ich lasse Chat für alle Tiers offen (Pro-Gate können wir später draufsetzen wenn gewünscht)

## Was ich konkret als nächstes mache

1. Migration: neue Tabellen + RLS + Helper-Functions + globale Conversation + Storage Bucket
2. Hooks/Server-Functions für Nachrichten, Conversations, Invites
3. UI: Bottom-Nav-Eintrag, Chat-Startseite, Conversation-View, Create-Group, Settings
4. Realtime + Presence + Typing
5. QA durchklicken (zwei Accounts simulieren)

Sag kurz „go", dann lege ich los. Wenn du in V1 etwas Bestimmtes zusätzlich brauchst (z.B. unbedingt Voice Messages sofort), sag's jetzt – sonst landet es in V2.