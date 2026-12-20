import Database from 'better-sqlite3'

new Database(process.env.MUSIC_PLAYER_DB).prepare("delete from settings where key = 'password_hash'").run()
console.log('Contraseña restablecida: vuelve la inicial (APP_PASSWORD o "cambiame") y se pedirá cambiarla al entrar.')
