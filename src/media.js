// Media is told apart by file extension, so no database change is needed for videos.
export const isVideo = url => /\.(mp4|webm|mov)(\?|#|$)/i.test(url || '');
