/** Make server-side "today" mean Bangladesh time, whatever the host's clock zone is. */
export function register() {
  process.env.TZ = 'Asia/Dhaka'
}
