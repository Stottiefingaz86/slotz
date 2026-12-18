/**
 * The lobby in other languages. The lobby is written in English; when a player picks another language, every piece
 * of interface text is swapped as it appears (menus, buttons, pages, sheets, toasts), from the dictionary below.
 * Game names, player names, chat messages and amounts stay as they are. SEO copy and guides are content with their
 * own pages per language (later: /es/… addresses with hreflang).
 */

type Dict = Record<string, string>;
type Pattern = [RegExp, (m: RegExpExecArray, t: (s: string) => string) => string];

const TIER: Dict = { Bronze: 'Bronce', Silver: 'Plata', Gold: 'Oro', Platinum: 'Platino', Diamond: 'Diamante', Black: 'Black', Obsidian: 'Obsidiana', Unranked: 'Sin rango' };

const ES: Dict = {
  ...TIER,
  // longer texts (VIP, referrals, missions, chat)
  "A new task every day, from Monday to Saturday, each paying cash or free spins. Finish four in a week to open the Sunday chest. Missions get bigger and pay more as you climb.": "Una tarea nueva cada día, de lunes a sábado, que paga efectivo o tiradas gratis. Completa cuatro en una semana para abrir el cofre del domingo. Las misiones crecen y pagan más a medida que subes.",
  "A share of every bet you place comes back to you. Claim it whenever you like from Rewards; the share grows as you climb.": "Parte de cada apuesta vuelve a ti. Cóbrala cuando quieras desde Recompensas; la parte crece a medida que subes.",
  "Bigger missions and rewards as your VIP level rises. Days reset at 00:00 UTC.": "Misiones y recompensas más grandes a medida que sube tu nivel VIP. Los días se reinician a las 00:00 UTC.",
  "Closes in": "Cierra en",
  "Draw in": "Sorteo en",
  "Drops in": "Cae en",
  "Tap to join in the chat": "Toca para unirte en el chat",
  "Every bet on every game counts towards your level, win or lose. Your level goes by the total you have wagered, and it never goes down.": "Cada apuesta en cualquier juego cuenta para tu nivel, ganes o pierdas. Tu nivel depende del total apostado y nunca baja.",
  "Every tier pays a cash bonus the moment you reach it. Find it waiting in Rewards. Your rakeback rises with every tier too.": "Cada nivel paga un bonus en efectivo en cuanto lo alcanzas. Te espera en Recompensas. Tu rakeback también sube con cada nivel.",
  "For as long as they play. A friend who joins through your link stays linked to you.": "Mientras sigan jugando. Un amigo que se une con tu enlace queda vinculado a ti.",
  "Friends who sign up without your link can type this code on the Register screen": "Los amigos que se registren sin tu enlace pueden escribir este código en la pantalla de registro",
  "From Platinum you get a personal VIP host and reloads; from Diamond, invitations to exclusive events.": "Desde Platino tienes anfitrión VIP personal y recargas; desde Diamante, invitaciones a eventos exclusivos.",
  "From Platinum: a personal host, reloads and bespoke offers.": "Desde Platino: anfitrión personal, recargas y ofertas a medida.",
  "Here, or in Rewards alongside your rakeback and bonuses. It goes straight into your balance.": "Aquí o en Recompensas, junto a tu rakeback y tus bonus. Va directo a tu saldo.",
  "It does the same job as your link. A friend who signs up without the link can type the code on the Register screen, and they’re linked to you.": "Hace lo mismo que tu enlace. Un amigo que se registre sin el enlace puede escribir el código en la pantalla de registro y quedará vinculado a ti.",
  "Join with the entry fee, or free in a freeroll · Play its games on your tournament credits · Top 10 by profit are paid": "Únete pagando la inscripción o gratis en un freeroll · Juega con tus créditos de torneo · Cobra el top 10 por beneficio",
  "No. Commission is only paid on other players, and accounts found referring themselves lose it.": "No. La comisión solo se paga por otros jugadores, y las cuentas que se invitan a sí mismas la pierden.",
  "No. Your level is based on everything you have ever wagered, so once you reach a tier it is yours to keep.": "No. Tu nivel se basa en todo lo que has apostado, así que una vez alcanzas un nivel, es tuyo para siempre.",
  "Our loyalty programme. Everyone is in it from their first bet: there is nothing to sign up for, and it costs nothing.": "Nuestro programa de fidelidad. Todos participan desde su primera apuesta: no hay que apuntarse y no cuesta nada.",
  "Rakeback, level-up cash and missions all grow with your tier, so the more you play the more comes back.": "El rakeback, el efectivo por nivel y las misiones crecen con tu nivel: cuanto más juegas, más vuelve a ti.",
  "Rewards wait in your Rewards drawer until you take them. Nothing expires while you are busy playing.": "Las recompensas te esperan en Recompensas hasta que las cojas. Nada caduca mientras juegas.",
  "Round-the-clock support for everyone, and a personal VIP host from Platinum up.": "Soporte 24 horas para todos y un anfitrión VIP personal desde Platino.",
  "Share your link. For as long as your friends play, 0.3% of everything they wager comes back to you.": "Comparte tu enlace. Mientras tus amigos jueguen, el 0,3% de todo lo que apuesten vuelve a ti.",
  "The top 100 share $25,000 at midnight UTC; prizes wait in Rewards.": "El top 100 se reparte $25.000 a medianoche UTC; los premios te esperan en Recompensas.",
  "You get 10% of our edge on every bet your friends place, which works out at 0.3% of what they wager. Wins and losses don’t change it.": "Recibes el 10% de nuestro margen en cada apuesta de tus amigos, lo que equivale al 0,3% de lo que apuestan. Que ganen o pierdan no lo cambia.",
  "Your commission builds up in Rewards. Claim it any time; there is no minimum.": "Tu comisión se acumula en Recompensas. Cóbrala cuando quieras; no hay mínimo.",
  "It’s quiet in here": "Esto está tranquilo",
  "Only real players chat on the Beta. Say hi, or come back when more people have joined.": "En la Beta solo chatean jugadores reales. Saluda o vuelve cuando se hayan unido más personas.",
  "Tap to join": "Toca para unirte",
  "Join": "Unirse",
  "Joined!": "¡Dentro!",
  "Rain Pot": "Bote de lluvia",
  "Next Rain": "Próxima lluvia",
  "Rain is paused on your account": "Las lluvias están en pausa en tu cuenta",
  "More than one account has signed in on this device. To keep rains fair, we pause them on accounts that share a device, so nobody can claim the same rain twice.": "Se ha iniciado sesión con más de una cuenta en este dispositivo. Para que las lluvias sean justas, las pausamos en las cuentas que comparten dispositivo, así nadie puede cobrar la misma lluvia dos veces.",
  "Sharing a computer or phone with family or a friend, or testing with a second account? That’s fine: send support your player ID and they’ll switch rains back on, usually within minutes. Everything else on your account works as normal.": "¿Compartes ordenador o móvil con familia o amigos, o estás probando con otra cuenta? No pasa nada: envía tu ID de jugador a soporte y reactivarán las lluvias, normalmente en minutos. Todo lo demás en tu cuenta funciona con normalidad.",
  "Your player ID": "Tu ID de jugador",
  "Contact support": "Contactar con soporte",
  "OK": "Vale",
  "Player ID copied": "ID de jugador copiado",
  "Hi there. How can we help?": "Hola. ¿En qué podemos ayudarte?",
  "We usually reply in a few minutes": "Solemos responder en pocos minutos",
  "Write a message…": "Escribe un mensaje…",
  // header, menus, navigation
  Home: 'Inicio', Casino: 'Casino', 'Casino Lobby': 'Lobby del casino', Slots: 'Slots', Originals: 'Originals', 'Scratch Cards': 'Rasca y gana', 'New Releases': 'Novedades', 'New Release': 'Novedad', 'Bonus Buy': 'Compra de bonus', 'Hold & Win': 'Hold & Win', Jackpots: 'Botes', 'Wheel Games': 'Juegos de rueda', Tumbles: 'Cascadas', Themes: 'Temáticas', 'Trending Games': 'Juegos en tendencia', 'Games For You': 'Juegos para ti', 'Continue Playing': 'Seguir jugando', Favourites: 'Favoritos', 'Top 10': 'Top 10', 'Top 100': 'Top 100',
  Promotions: 'Promociones', 'All Promotions': 'Todas las promociones', Rewards: 'Recompensas', 'Booster Packs': 'Sobres', 'Booster pack': 'Sobre', 'VIP Club': 'Club VIP', 'Refer a Friend': 'Invita a un amigo', 'Refer-A-Friend': 'Invita a un amigo', 'Refer friends': 'Invitar amigos', 'Community Chat': 'Chat', left: 'restante', 'Unranked ·': 'Sin rango ·', 'Live Support': 'Soporte en directo', 'Add to home screen': 'Añadir a pantalla de inicio', 'Add Raw Casino to your home screen': 'Añade Raw Casino a tu pantalla de inicio', 'One tap to open it, full screen, like an app.': 'Ábrelo con un toque, a pantalla completa, como una app.', 'Added to home screen': 'Añadido a la pantalla de inicio', iPhone: 'iPhone', Android: 'Android', 'or add it yourself': 'o añádela tú mismo', 'Add to Favourites': 'Añadir a favoritos', 'Find on Page': 'Buscar en la página', 'Add to Home Screen': 'Añadir a pantalla de inicio', 'New tab': 'Nueva pestaña', History: 'Historial', 'Install app': 'Instalar app', 'Inside Raw Casino': 'Dentro de Raw Casino', Tournaments: 'Torneos', Challenges: 'Retos', 'Daily Race': 'Carrera diaria', 'Daily race': 'Carrera diaria', 'Daily Missions': 'Misiones diarias', 'Daily missions': 'Misiones diarias', 'Daily Mission': 'Misión diaria',
  Search: 'Buscar', 'Search games': 'Buscar juegos', 'Search Currencies': 'Buscar monedas', 'Close search': 'Cerrar búsqueda', Menu: 'Menú', 'Close menu': 'Cerrar menú', 'Collapse menu': 'Contraer menú', 'Quick menu': 'Menú rápido', Categories: 'Categorías', Notifications: 'Notificaciones', 'My account': 'Mi cuenta', Account: 'Cuenta', Wallet: 'Cartera', 'Wallet Settings': 'Ajustes de la cartera', 'Chat and For You': 'Chat y Para ti', Chat: 'Chat', 'For You': 'Para ti', Footer: 'Pie de página', Site: 'Sitio', 'Scroll left': 'Desplazar a la izquierda', 'Scroll right': 'Desplazar a la derecha', Previous: 'Anterior', Next: 'Siguiente', Close: 'Cerrar', Back: 'Volver', Open: 'Abrir', View: 'Ver', Show: 'Mostrar', 'Show more': 'Mostrar más', 'See more': 'Ver más', 'See less': 'Ver menos', 'Show all games': 'Ver todos los juegos', 'Loading…': 'Cargando…', Select: 'Seleccionar', Save: 'Guardar', Submit: 'Enviar', Send: 'Enviar', Copy: 'Copiar', 'Copy link': 'Copiar enlace', 'Copy code': 'Copiar código', 'Copy address': 'Copiar dirección', Share: 'Compartir', Continue: 'Continuar', Verify: 'Verificar', Preview: 'Vista previa', Soon: 'Pronto', 'Coming soon': 'Próximamente', Live: 'En directo', 'live now': 'en directo', Free: 'Gratis', All: 'Todo', Hidden: 'Oculto', Hot: 'Popular', Popular: 'Popular', 'Game of the Week': 'Juego de la semana', 'Game of the week': 'Juego de la semana',
  // account and sign-in
  'Sign in': 'Iniciar sesión', 'Log in': 'Iniciar sesión', 'Sign up': 'Registrarse', Register: 'Registrarse', 'Log out': 'Cerrar sesión', 'Sign in with a passkey': 'Entrar con una llave de acceso', 'Create your account': 'Crea tu cuenta', 'Already have an account?': '¿Ya tienes cuenta?', 'Or continue with': 'O continúa con', 'or with email': 'o con tu email', 'Continue with Google': 'Continuar con Google', 'Continue with Apple': 'Continuar con Apple', 'Connect a wallet': 'Conectar una cartera', Email: 'Email', Password: 'Contraseña', 'Show password': 'Mostrar contraseña', 'Referral code': 'Código de invitación', 'Referral code (optional)': 'Código de invitación (opcional)', '+ Add a referral code': '+ Añadir un código de invitación', "I'm 18 or older and accept the": 'Tengo 18 años o más y acepto los', and: 'y', Terms: 'Términos', 'Takes under a minute. Play straight after.': 'Tardas menos de un minuto. Juega al momento.', 'Beta: your account is checked by email and password.': 'Beta: tu cuenta se comprueba con email y contraseña.', 'Switch to the demo': 'Cambiar a la demo', 'Real Site (beta): real accounts and activity only': 'Sitio real (beta): solo cuentas y actividad reales', Beta: 'Beta', Demo: 'Demo', 'Fun Play': 'Modo diversión', Welcome: 'Bienvenido', 'Welcome back': 'Hola de nuevo', 'Welcome offer': 'Oferta de bienvenida', '10+ characters': '10+ caracteres', 'A letter': 'Una letra', 'A number': 'Un número', 'Demo: any of these signs you back in to your play-money account.': 'Demo: cualquiera de estas opciones te devuelve a tu cuenta de dinero ficticio.',
  Settings: 'Ajustes', Profile: 'Perfil', Security: 'Seguridad', Preferences: 'Preferencias', Verification: 'Verificación', Username: 'Nombre de usuario', 'Set a username': 'Elige un nombre de usuario', 'Pick a name others will see': 'Elige el nombre que verán los demás', 'Save email': 'Guardar email', 'Used for receipts, security alerts and anything official.': 'Para recibos, alertas de seguridad y todo lo oficial.', 'Confirmation emails switch on with accounts.': 'Los emails de confirmación se activan con las cuentas.', 'Phone number': 'Teléfono', 'Country code': 'Prefijo', 'For account recovery and two-step checks by text.': 'Para recuperar tu cuenta y la verificación en dos pasos por SMS.', '6-digit code from your authenticator app': 'Código de 6 cifras de tu app de autenticación', Language: 'Idioma', 'Responsible play': 'Juego responsable', 'Responsible Gambling': 'Juego responsable',
  // wallet
  Deposit: 'Depositar', Withdraw: 'Retirar', Buy: 'Comprar', Tip: 'Propina', Redeem: 'Canjear', Balance: 'Saldo', Credits: 'Créditos', 'Choose currency': 'Elige la moneda', 'Select Crypto': 'Elige la cripto', 'Select Network': 'Elige la red', 'Deposit Address': 'Dirección de depósito', 'Please select a crypto to see your deposit address': 'Elige una cripto para ver tu dirección de depósito', Deposits: 'Depósitos', Withdrawals: 'Retiradas', 'with your first deposit of $20 or more': 'con tu primer depósito de $20 o más', on: 'en',
  // rewards, VIP, missions
  Claim: 'Cobrar', 'Claim rakeback': 'Cobrar rakeback', 'Claim when you like': 'Cobra cuando quieras', 'Ready to claim': 'Listo para cobrar', 'ready to claim': 'listos para cobrar', Rakeback: 'Rakeback', 'Rakeback on every bet': 'Rakeback en cada apuesta', 'Daily Bonus': 'Bonus diario', 'Daily Reload': 'Recarga diaria', 'Weekly Bonus': 'Bonus semanal', 'Monthly Bonus': 'Bonus mensual', 'Monthly bonus': 'Bonus mensual', 'Weekly boost': 'Impulso semanal', 'Weekly chest': 'Cofre semanal', 'Weekly free spins': 'Tiradas gratis semanales', 'Level-up bonus': 'Bonus de nivel', 'Level-up cash': 'Efectivo por subir de nivel', 'Rank-up bonus': 'Bonus por subir de rango', 'Level up': 'Sube de nivel', 'Free spins': 'Tiradas gratis', 'free spins': 'tiradas gratis', 'Your prizes': 'Tus premios', 'Nothing yet': 'Nada todavía', 'Nothing here yet': 'Aún no hay nada', 'Play to earn': 'Juega para ganar', 'Play to earn rakeback': 'Juega para ganar rakeback', 'Rewards we give you': 'Recompensas que te damos', 'A reward a day': 'Una recompensa al día', 'A reward every day': 'Una recompensa cada día', 'Open to see today’s task': 'Ábrela para ver la tarea de hoy', 'See missions': 'Ver misiones', 'Your level': 'Tu nivel', 'Next tier': 'Siguiente nivel', 'Next level pays': 'El siguiente nivel paga', 'Perks': 'Ventajas', 'Perks by tier': 'Ventajas por nivel', 'The benefits': 'Las ventajas', 'Personal VIP host': 'Anfitrión VIP personal', 'Your own VIP host': 'Tu propio anfitrión VIP', 'Higher limits': 'Límites más altos', Reloads: 'Recargas', 'Bespoke rewards': 'Recompensas a medida', 'Exclusive events': 'Eventos exclusivos', 'Cash every rank': 'Efectivo en cada rango', 'Climb the ranks': 'Sube de rango', 'Start your climb': 'Empieza a subir', 'Every wager': 'Cada apuesta', 'On every bet': 'En cada apuesta', 'Every day': 'Cada día', 'Always on': 'Siempre activo', Loyalty: 'Fidelidad', 'See the VIP Club': 'Ver el Club VIP', 'View VIP Club': 'Ver el Club VIP', 'Double VIP progress': 'Progreso VIP doble', '2× VIP': '2× VIP', 'Every wager on our Originals counts twice towards your next VIP level.': 'Cada apuesta en nuestros Originals cuenta el doble para tu siguiente nivel VIP.', 'Rewards that keep up': 'Recompensas que crecen contigo', 'Bronze from your first bets': 'Bronce desde tus primeras apuestas', 'Rakeback, level-up cash and a personal host': 'Rakeback, efectivo por nivel y un anfitrión personal', 'Back on every bet, claim any time': 'Te devolvemos parte de cada apuesta, cóbralo cuando quieras', 'A share of every bet back, ready when you are': 'Parte de cada apuesta vuelve a ti, lista cuando quieras', 'A share of every bet back, ready when you are.': 'Parte de cada apuesta vuelve a ti, lista cuando quieras.', 'Up to 1.2% of every bet back, claim any time.': 'Hasta el 1,2% de cada apuesta de vuelta, cóbralo cuando quieras.', 'Paid every time you reach a new VIP level.': 'Se paga cada vez que alcanzas un nuevo nivel VIP.', 'Seven tiers, and each one pays out the moment you reach it.': 'Siete niveles, y cada uno paga en cuanto lo alcanzas.', 'Questions': 'Preguntas', 'How it works': 'Cómo funciona', 'What is the VIP Club?': '¿Qué es el Club VIP?', 'How do I level up?': '¿Cómo subo de nivel?', 'What do I get for ranking up?': '¿Qué consigo al subir de rango?', 'What is rakeback?': '¿Qué es el rakeback?', 'What are daily missions?': '¿Qué son las misiones diarias?', 'When do VIP hosts and events start?': '¿Desde cuándo hay anfitriones VIP y eventos?', 'Can I drop a tier?': '¿Puedo bajar de nivel?', 'A mission a day and a chest on Sunday.': 'Una misión al día y un cofre el domingo.', 'A mission a day and a chest on Sunday, bigger as you climb.': 'Una misión al día y un cofre el domingo, más grandes a medida que subes.', 'A new mission every day and a chest on Sunday': 'Una misión nueva cada día y un cofre el domingo', 'Finish 4 of this week’s missions': 'Completa 4 misiones de esta semana', 'Sign in and play: every real-money bet counts.': 'Inicia sesión y juega: cuenta cada apuesta con dinero real.', 'Switch to Casino to claim rewards': 'Cambia a Casino para cobrar recompensas', Missed: 'Perdida', Finished: 'Terminado', Mon: 'Lun', Tue: 'Mar', Wed: 'Mié', Thu: 'Jue', Fri: 'Vie', Sat: 'Sáb', Sun: 'Dom',
  // races, tournaments, promos
  Board: 'Tabla', Leaderboard: 'Clasificación', 'Race Leaderboard': 'Clasificación de la carrera', 'Not in yet': 'Aún no participas', 'Your first bet enters you': 'Tu primera apuesta te inscribe', 'Your position': 'Tu posición', 'Your wagered': 'Tu apostado', 'Your current prize': 'Tu premio actual', 'Finish in the top 100 to win': 'Termina en el top 100 para ganar', 'Daily Race prize': 'Premio de la carrera diaria', 'Ends in': 'Termina en', Ends: 'Termina', 'Starts in': 'Empieza en', 'Opens in': 'Abre en', 'Opens tomorrow': 'Abre mañana', 'Time left': 'Tiempo restante', Hours: 'Horas', Minutes: 'Minutos', Seconds: 'Segundos', 'Prize pool': 'Bote de premios', Prize: 'Premio', Entry: 'Inscripción', Joined: 'Inscritos', 'Join free': 'Únete gratis', Freerolls: 'Freerolls', 'Daily Freeroll': 'Freeroll diario', 'Hourly Freeroll': 'Freeroll cada hora', Upcoming: 'Próximos', 'All tournaments': 'Todos los torneos', 'See tournaments': 'Ver torneos', Compete: 'Compite', 'Same stack. Most profit wins.': 'Mismo saldo. Gana quien más beneficio saque.', 'Freerolls and cash tournaments on our games.': 'Freerolls y torneos con premios en efectivo en nuestros juegos.', 'Everyone starts with the same credits. When the clock runs out, the top 10 share the pool in real money.': 'Todos empiezan con los mismos créditos. Cuando se acaba el tiempo, el top 10 se reparte el bote en dinero real.', 'Cash entry and freerolls: everyone starts level, top 10 by profit share the pool': 'Con inscripción o gratis: todos empiezan igual y el top 10 por beneficio se reparte el bote', 'Be first to hit the target multiplier on a game and win the prize': 'Sé el primero en alcanzar el multiplicador objetivo en un juego y gana el premio', 'Hit the target': 'Alcanza el objetivo', 'Race, tournaments & more': 'Carrera, torneos y más', 'The top 100 by wager share $25,000 every day.': 'Los 100 que más apuesten se reparten $25.000 cada día.', 'Chat Rain': 'Lluvia en el chat', 'Make it rain': 'Haz que llueva', 'Next rain': 'Próxima lluvia', 'Next Rain Pot': 'Próximo bote de lluvia', 'Up to 40 winners': 'Hasta 40 ganadores', 'up for grabs': 'en juego',
  // packs
  'Open a pack': 'Abre un sobre', 'Open a pack for bonus rounds on our slots': 'Abre un sobre para conseguir rondas de bonus en nuestros slots', 'Open a pack for bonus rounds on our slots.': 'Abre un sobre para conseguir rondas de bonus en nuestros slots.', 'Mega Bonus': 'Mega Bonus', Starter: 'Inicial', 'Bonus rounds': 'Rondas de bonus', 'Bonus buys': 'Compras de bonus', 'Instant Wins': 'Premios instantáneos', 'Big wins': 'Grandes premios', 'Free spins and bonus rounds inside. Play your prize straight away, sell it back, or keep it in Rewards for later.': 'Tiradas gratis y rondas de bonus dentro. Juega tu premio al momento, véndelo o guárdalo en Recompensas para después.',
  // referrals
  'Invite friends': 'Invita a tus amigos', 'Bring your friends.': 'Trae a tus amigos.', 'Earn on every bet.': 'Gana con cada apuesta.', 'Earn on every bet your friends place': 'Gana con cada apuesta de tus amigos', 'Earn on every bet your friends place.': 'Gana con cada apuesta de tus amigos.', 'Your referral link': 'Tu enlace de invitación', 'Share your link': 'Comparte tu enlace', 'Get your link': 'Consigue tu enlace', 'Or share your code': 'O comparte tu código', 'More ways to share': 'Más formas de compartir', 'Send invite': 'Enviar invitación', 'Friend’s email': 'Email de tu amigo', 'Your friends': 'Tus amigos', 'No friends yet': 'Aún no hay amigos', 'Friends referred': 'Amigos invitados', 'Commission earned': 'Comisión ganada', 'Your commission': 'Tu comisión', 'Referral commission': 'Comisión por invitación', 'Their wagers': 'Sus apuestas', 'They join and play': 'Se unen y juegan', 'You earn on every bet': 'Ganas con cada apuesta', 'People who know you': 'Gente que te conoce', Friend: 'Amigo', 'Share on X': 'Compartir en X', 'Share on Telegram': 'Compartir en Telegram', 'Share on WhatsApp': 'Compartir en WhatsApp', 'Share on Facebook': 'Compartir en Facebook', 'How much do I earn?': '¿Cuánto gano?', 'How long do I earn for?': '¿Durante cuánto tiempo gano?', 'Where do I claim my commission?': '¿Dónde cobro mi comisión?', 'Can I refer myself?': '¿Puedo invitarme a mí mismo?', 'What is my referral code for?': '¿Para qué sirve mi código?', 'Send it to friends, post it in your group chat, or invite by email.': 'Envíalo a tus amigos, publícalo en tu grupo o invita por email.', 'Share your link and they’ll appear here as soon as they join.': 'Comparte tu enlace y aparecerán aquí en cuanto se unan.', 'Anyone who signs up through your link is linked to you for good.': 'Quien se registre con tu enlace queda vinculado a ti para siempre.', '0.3% of everything they wager comes back to you as commission.': 'El 0,3% de todo lo que apuesten vuelve a ti como comisión.',
  // bets and history
  'My Bets': 'Mis apuestas', 'All Bets': 'Todas las apuestas', 'All bets': 'Todas las apuestas', 'High Rollers': 'Grandes apostadores', 'Big Win Hunters': 'Cazadores de premios', Transactions: 'Movimientos', Bets: 'Apuestas', Game: 'Juego', User: 'Usuario', Player: 'Jugador', Players: 'Jugadores', Time: 'Hora', 'Bet amount': 'Apuesta', Multiplier: 'Multiplicador', Payout: 'Pago', Wins: 'Premios', Won: 'Ganado', Wagered: 'Apostado', Net: 'Neto', Rank: 'Puesto', You: 'Tú', 'No bets yet.': 'Aún no hay apuestas.', 'No bets here yet': 'Aún no hay apuestas aquí', 'Your rounds show up here as soon as you play.': 'Tus rondas aparecen aquí en cuanto juegas.', 'Deposits, rewards and Booster Pack purchases appear here.': 'Aquí aparecen depósitos, recompensas y compras de sobres.', 'Last active': 'Última actividad', 'Wins go to your balance': 'Los premios van a tu saldo',
  // games
  Play: 'Jugar', 'Play now': 'Jugar ahora', 'Mini player': 'Minirreproductor', 'Win up to': 'Gana hasta', playing: 'jugando', 'Play the sound': 'Activar el sonido', 'Provably Fair': 'Juego demostrablemente justo', 'Scratch & Win': 'Rasca y gana', 'Mining & Gems': 'Minas y gemas',
  // chat
  'Type your message': 'Escribe tu mensaje', 'Sign in to chat': 'Inicia sesión para chatear', 'Chat rules': 'Normas del chat', Emoji: 'Emoji', Reply: 'Responder', 'Online:': 'En línea:', 'Chat paused due to scroll': 'Chat en pausa por el desplazamiento', "The chat server isn't live yet: other players here are simulated": 'El servidor del chat aún no está activo: los demás jugadores son simulados',
  // footer and guides
  Support: 'Soporte', About: 'Acerca de', 'Help & Guides': 'Ayuda y guías', Guides: 'Guías', 'How VIP Works': 'Cómo funciona el VIP', 'What is RTP?': '¿Qué es el RTP?', 'Terms of Service': 'Términos del servicio', 'Privacy Policy': 'Política de privacidad', 'Play responsibly. Every round can be checked from its seeds.': 'Juega con responsabilidad. Cada ronda se puede comprobar con sus semillas.', 'Play responsibly. Every round can be checked from its seeds. Demo: balances are play money.': 'Juega con responsabilidad. Cada ronda se puede comprobar con sus semillas. Demo: los saldos son dinero ficticio.', 'Slots, Originals and scratch cards made by Raw Studio, with rakeback on every bet and cash rewards with no wagering.': 'Slots, Originals y rasca y gana de Raw Studio, con rakeback en cada apuesta y recompensas en efectivo sin requisitos de apuesta.', 'Last updated': 'Última actualización',
  // home
  'Every wager matters.': 'Cada apuesta cuenta.', 'matters.': 'cuenta.', 'Every wager matters: the top 100 share $25,000 every day': 'Cada apuesta cuenta: el top 100 se reparte $25.000 cada día', 'Our own Originals, rakeback on every bet, a $25k race every day. Play free, or sign up and play for real.': 'Nuestros propios Originals, rakeback en cada apuesta y una carrera de $25k cada día. Juega gratis o regístrate y juega de verdad.', 'Built for winners. The more you play, the more we pay: rakeback on every bet, cash every time you rank up, bigger missions as you climb. Originals count double.': 'Hecho para ganar. Cuanto más juegas, más te pagamos: rakeback en cada apuesta, efectivo cada vez que subes de rango y misiones más grandes a medida que subes. Los Originals cuentan el doble.',
};

const ES_PATTERNS: Pattern[] = [
  [/^Search (.+)$/, (m) => `Buscar en ${m[1]}`],
  [/^(\w+) ·$/, (m, t) => `${t(m[1]!)} ·`],
  [/^A new mission every day and a chest on Sunday\. Resets in (.+)\.$/, (m) => `Una misión nueva cada día y un cofre el domingo. Se reinicia en ${m[1]}.`],
  [/^Rain is falling: (\$[\d.,]+) for up to (\d+) players\. Open the chat to join\.$/, (m) => `Está lloviendo: ${m[1]} para hasta ${m[2]} jugadores. Abre el chat para unirte.`],
  [/^Up to (\d+) winners · (\d+) in$/, (m) => `Hasta ${m[1]} ganadores · ${m[2]} dentro`],
  [/^on (\d+) players$/, (m) => `para ${m[1]} jugadores`],
  [/^Everyone’s in: your first bet on any game puts you on the board\. (\$[\d.,]+) wagered today makes the top (\d+)\.$/, (m) => `Todos participan: tu primera apuesta en cualquier juego te pone en la tabla. Con ${m[1]} apostados hoy entras en el top ${m[2]}.`],
  [/^([\d,.]+) playing$/, (m) => `${m[1]} jugando`],
  [/^([\d,.]+) games?$/, (m) => `${m[1]} juego${m[1] === '1' ? '' : 's'}`],
  [/^([\d,.]+) ready to claim$/, (m) => `${m[1]} listo${m[1] === '1' ? '' : 's'} para cobrar`],
  [/^([\d,.]+) spins$/, (m) => `${m[1]} tiradas`],
  [/^(\d+)([hmd]) ago$/, (m) => `hace ${m[1]}${m[2]}`],
  [/^(\$[\d.,]+[kKM]?) wagered$/, (m) => `${m[1]} apostado`],
  [/^(\$[\d.,]+[kKM]?) to (\w+)$/, (m, t) => `${m[1]} para ${t(m[2]!)}`],
  [/^(\$[\d.,]+[kKM]?) more to level up$/, (m) => `${m[1]} más para subir de nivel`],
  [/^([\d.]+%) to (\w+)$/, (m, t) => `${m[1]} para ${t(m[2]!)}`],
  [/^(\$[\d.,]+) a spin$/, (m) => `${m[1]} por tirada`],
  [/^([\d.]+%) Rakeback$/, (m) => `${m[1]} de rakeback`],
  [/^At (\w+)$/, (m, t) => `En ${t(m[1]!)}`],
  [/^Today: (.+)$/, (m) => `Hoy: ${m[1]}`],
  [/^([\d,]+) racing today · top (\d+) paid$/, (m) => `${m[1]} compitiendo hoy · cobran los ${m[2]} primeros`],
  [/^(\d+) \/ (\d+) missions$/, (m) => `${m[1]} / ${m[2]} misiones`],
  [/^Join · (.+)$/, (m) => `Unirse · ${m[1]}`],
  [/^Opens (\d\d:\d\d)$/, (m) => `Abre a las ${m[1]}`],
  [/^Opens in (\d+) days$/, (m) => `Abre en ${m[1]} días`],
  [/^Daily Race: (.+)$/, (m) => `Carrera diaria: ${m[1]}`],
  [/^(\$[\d.,]+[kKM]?) (Daily )?Race$/, (m) => `Carrera ${m[2] ? 'diaria ' : ''}de ${m[1]}`],
  [/^Win up to ([\d,.]+×) your bet$/, (m) => `Gana hasta ${m[1]} tu apuesta`],
  [/^Wager (\$[\d.,]+) on (.+)$/, (m) => `Apuesta ${m[1]} en ${m[2]}`],
  [/^Play (\d+) rounds of Originals$/, (m) => `Juega ${m[1]} rondas de Originals`],
  [/^Play (\d+) different games$/, (m) => `Juega a ${m[1]} juegos distintos`],
  [/^Scratch (\d+) cards$/, (m) => `Rasca ${m[1]} tarjetas`],
  [/^Land a ([\d,.]+×) win on any slot$/, (m) => `Consigue un premio de ${m[1]} en cualquier slot`],
  [/^Cash out at ([\d,.]+×) or more (\d+) times in (.+)$/, (m) => `Retira a ${m[1]} o más ${m[2]} veces en ${m[3]}`],
  [/^Favourite (.+)$/, (m) => `Añadir a favoritos: ${m[1]}`],
  [/^Play (.+) in mini player$/, (m) => `Jugar a ${m[1]} en el minirreproductor`],
  [/^See all (.+)$/, (m, t) => `Ver todo: ${t(m[1]!)}`],
  [/^(.+): coming soon$/, (m) => `${m[1]}: próximamente`],
  [/^(.+) pack, (\$[\d.,]+)$/, (m) => `Sobre ${m[1]}, ${m[2]}`],
  [/^VIP Club, (\w+)$/, (m, t) => `Club VIP, ${t(m[1]!)}`],
  [/^Member since (\w+) (\d{4}) · ID$/, (m) => `Miembro desde ${MONTH[m[1]!] ?? m[1]} de ${m[2]} · ID`],
  [/^Member since (\w+) (\d{4})$/, (m) => `Miembro desde ${MONTH[m[1]!] ?? m[1]} de ${m[2]}`],
  [/^Resets in (.+)$/, (m) => `Se reinicia en ${m[1]}`],
  [/^Last updated (.+)$/, (m) => `Última actualización: ${m[1]}`],
  [/^Updated (.+)$/, (m) => `Actualizado: ${m[1]}`],
  [/^on (.+)$/, (m) => `en ${m[1]}`],
  [/^(\$[\d.,]+[kKM]?) falls on chat every (\d+) minutes\.$/, (m) => `Caen ${m[1]} en el chat cada ${m[2]} minutos.`],
  [/^(\$[\d.,]+) to enter · 1 in (\d+) win$/, (m) => `${m[1]} para entrar · gana 1 de cada ${m[2]}`],
];
const MONTH: Dict = { January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio', July: 'julio', August: 'agosto', September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre' };

const LANGS: Record<string, { dict: Dict; patterns: Pattern[] }> = { es: { dict: ES, patterns: ES_PATTERNS } };

/** text in these is never translated: game and player names, chat, amounts, code, content pages */
const SKIP = '.xm-t, .xm-u, .xm-re, [data-no-tr], script, style, noscript, code, textarea, .seo-txt, .guide-body, .guide-h h1, .guide-card, .tile .t-name, .pl-title h2';

let lang = 'en';
const done = new WeakMap<Node, string>();

/** one string in the current language (unknown strings stay in English) */
export function tr(s: string): string {
  const L = LANGS[lang];
  if (!L) return s;
  const key = s.replace(/\s+/g, ' ').trim();
  if (!key) return s;
  const hit = L.dict[key];
  if (hit !== undefined) return s.replace(key, hit);
  for (const [re, f] of L.patterns) {
    const m = re.exec(key);
    if (m) return s.replace(key, f(m, (x) => L.dict[x] ?? x));
  }
  return s;
}

function textNode(n: Text) {
  const v = n.nodeValue ?? '';
  if (done.get(n) === v || !/[A-Za-z]/.test(v)) return;
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  const out = tr(v);
  if (out !== v) n.nodeValue = out;
  done.set(n, n.nodeValue ?? '');
}
const ATTRS = ['placeholder', 'aria-label', 'title'];
function element(el: Element) {
  if (el.closest(SKIP)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && /[A-Za-z]/.test(v)) {
      const out = tr(v);
      if (out !== v) el.setAttribute(a, out);
    }
  }
}
function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return textNode(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const el = root as Element;
  if (el.matches(SKIP)) return;
  element(el);
  el.querySelectorAll('[placeholder],[aria-label],[title]').forEach(element);
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let t: Node | null;
  while ((t = w.nextNode())) textNode(t as Text);
}

/** switch the page to a language: everything on screen now, and everything that appears later */
export function startI18n(code: string) {
  lang = code in LANGS ? code : 'en';
  document.documentElement.lang = lang;
  if (lang === 'en') return;
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') textNode(m.target as Text);
      else if (m.type === 'attributes') element(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export const currentLang = () => lang;
