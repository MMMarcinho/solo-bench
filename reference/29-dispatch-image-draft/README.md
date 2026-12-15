Copy `app.mjs` over the file of the same name in a copy of the frozen starter; keep its HTML and configuration intact. For the alternate design, copy `resident.mjs` over `app.mjs` instead.

The primary solution keeps the attached files in the same draft state as the text, outside the view-specific DOM. Every new view projects the current attachment list. The other keeps the actual form (and its attachment state) resident as the surrounding view changes. Both serialize the current files under the receiver's configured multipart endpoint and clear the draft after a successful response.
