// import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef, HostListener, NgZone, ChangeDetectorRef } from '@angular/core';
// import { CommonModule } from '@angular/common';
// import * as Matter from 'matter-js';

// @Component({
//   selector: 'app-juego-catapulta',
//   standalone: true,
//   imports: [CommonModule],
//   templateUrl: './juego-catapulta.component.html',
//   styleUrls: ['./juego-catapulta.component.scss']
// })
// export class JuegoCatapultaComponent implements OnInit, AfterViewInit, OnDestroy {
//   @ViewChild('canvasContainer', { static: true }) canvasContainer!: ElementRef;
//   @ViewChild('backgroundCanvas', { static: true }) backgroundCanvas!: ElementRef;

//   // Variables de estado del juego (UI)
//   score = 0;
//   shotsLeft = 5;
//   winningScore = 9;
//   timerDisplay = '00:00';
//   baseAngle = -45;
  
//   showFeedbackMsg = false;
//   feedbackText = '';

//   get displayAngle(): number {
//     return Math.abs(this.baseAngle);
//   }

//   // Matter.js y físicas
//   private engine!: Matter.Engine;
//   private render!: Matter.Render;
//   private runner!: Matter.Runner;
//   private world!: Matter.World;
//   private rock!: Matter.Body;
//   private elastic!: Matter.Constraint;

//   // Lógica interna
//   private GAME_WIDTH = window.innerWidth;
//   private GAME_HEIGHT = window.innerHeight;
//   private isDragging = false;
//   private isReleased = false;
//   private isGameOver = false;
  
//   private particles: any[] = [];
//   private scorePopups: any[] = [];
  
//   private pedHeight = 180;
//   private boxSize = 35;
//   private pedestalTopY = 0;
//   private armLength = 70;
//   private pivot = { x: 0, y: 0 };

//   // Cronómetro
//   private gameStartTime = 0;
//   private gameElapsedSeconds = 0;
//   private timerInterval: any = null;

//   // Tren
//   private trainCtx!: CanvasRenderingContext2D | null;
//   private animationFrameId: number | null = null;
//   private trainLastTime = 0;
//   private train = {
//     active: false,
//     x: -520,
//     speed: 150,
//     width: 520,
//     height: 82,
//     y: 0,
//     nextDeparture: 0,
//     startedAt: 0
//   };

//   private feedbackTimer: any;

//   constructor(private ngZone: NgZone, private cdr: ChangeDetectorRef) {}

//   ngOnInit(): void {
//     this.updateDimensions();
//   }

//   ngAfterViewInit(): void {
//     this.ngZone.runOutsideAngular(() => {
//       this.initGame();
//     });
//   }

//   ngOnDestroy(): void {
//     this.stopGameTimer();
//     if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
//     if (this.render) Matter.Render.stop(this.render);
//     if (this.runner) Matter.Runner.stop(this.runner);
//     if (this.engine) Matter.Engine.clear(this.engine);
//   }

//   @HostListener('window:resize')
//   onResize() {
//     this.updateDimensions();
//     if (this.trainCtx) this.setupTrainCanvas();
//     this.ngZone.runOutsideAngular(() => this.initGame());
//   }

//   @HostListener('window:keydown', ['$event'])
//   onKeyDown(e: KeyboardEvent) {
//     const key = e.key.toLowerCase();
//     if (key === 'w' || key === 'arrowup') this.changeAngle(-5);
//     if (key === 's' || key === 'arrowdown') this.changeAngle(5);
//   }

//   private updateDimensions() {
//     this.GAME_WIDTH = window.innerWidth;
//     this.GAME_HEIGHT = window.innerHeight;
//     this.pivot = { x: this.GAME_WIDTH * 0.15, y: this.GAME_HEIGHT - 200 };
//   }

//   private getAnchor() {
//     const rad = this.baseAngle * Math.PI / 180;
//     return {
//       x: this.pivot.x + Math.cos(rad) * this.armLength,
//       y: this.pivot.y + Math.sin(rad) * this.armLength
//     };
//   }

//   changeAngle(delta: number) {
//     this.baseAngle += delta;
//     if (this.baseAngle > 0) this.baseAngle = 0;
//     if (this.baseAngle < -90) this.baseAngle = -90;
    
//     this.cdr.detectChanges();

//     const newAnchor = this.getAnchor();
//     if (this.elastic) this.elastic.pointA = newAnchor;
//     if (this.elastic && this.elastic.bodyB === this.rock && !this.isDragging) {
//       Matter.Body.setPosition(this.rock, newAnchor);
//       Matter.Body.setVelocity(this.rock, { x: 0, y: 0 });
//     }
//   }

//   initGame() {
//     if (this.engine) {
//       Matter.Render.stop(this.render);
//       Matter.Runner.stop(this.runner);
//       Matter.Engine.clear(this.engine);
//       this.canvasContainer.nativeElement.innerHTML = '';
//     }

//     this.setupTrainCanvas();

//     this.ngZone.run(() => {
//       this.score = 0;
//       this.shotsLeft = 5;
//       this.isGameOver = false;
//       this.cdr.detectChanges();
//     });

//     this.particles = [];
//     this.scorePopups = [];
//     this.resetGameTimer();

//     this.engine = Matter.Engine.create();
//     this.world = this.engine.world;

//     this.render = Matter.Render.create({
//       element: this.canvasContainer.nativeElement,
//       engine: this.engine,
//       options: {
//         width: this.GAME_WIDTH,
//         height: this.GAME_HEIGHT,
//         wireframes: false,
//         background: 'transparent'
//       }
//     });

//     const groundHeight = 70; 
//     const ground = Matter.Bodies.rectangle(this.GAME_WIDTH / 2, this.GAME_HEIGHT - (groundHeight / 2), this.GAME_WIDTH * 2, groundHeight, {
//       label: 'ground', isStatic: true, render: { visible: false } 
//     });

//     const wallRight = Matter.Bodies.rectangle(this.GAME_WIDTH + 50, this.GAME_HEIGHT / 2, 100, this.GAME_HEIGHT, { isStatic: true });
//     const wallLeft = Matter.Bodies.rectangle(-50, this.GAME_HEIGHT / 2, 100, this.GAME_HEIGHT, { isStatic: true });

//     const pedWidth = 250;
//     this.pedHeight = 180;
//     const pedY = this.GAME_HEIGHT - groundHeight - (this.pedHeight / 2);
//     this.pedestalTopY = pedY - (this.pedHeight / 2);
//     const pedX = this.GAME_WIDTH * 0.75;
    
//     const pedestal = Matter.Bodies.rectangle(pedX, pedY, pedWidth, this.pedHeight, {
//       isStatic: true, chamfer: { radius: 5 }, 
//       render: { fillStyle: '#8fa0a8', strokeStyle: '#6b7b84', lineWidth: 2 } 
//     });

//     Matter.Composite.add(this.world, [ground, wallRight, wallLeft, pedestal]);

//     // Cajas (Muro exacto de 3x3 = 9 cubos)
//     const stackX = pedX - (this.boxSize * 1.5); 
//     const stackY = this.pedestalTopY - (this.boxSize * 3); 

//     // Asegúrate de que diga "Composites.stack" y no "pyramid"
//     const stack = Matter.Composites.stack(stackX, stackY, 3, 3, 0, 0, (x: number, y: number) => {
//       return Matter.Bodies.rectangle(x, y, this.boxSize, this.boxSize, {
//         label: 'target', 
//         restitution: 0.4, 
//         friction: 0.5, 
//         density: 0.002, 
//         render: { fillStyle: '#f44336', strokeStyle: '#d32f2f', lineWidth: 2 } 
//       });
//     });
//     Matter.Composite.add(this.world, stack);

//     this.loadRock();
//     this.elastic = Matter.Constraint.create({
//       pointA: this.getAnchor(),
//       bodyB: this.rock,
//       stiffness: 0.04,
//       damping: 0.1,
//       render: { strokeStyle: '#2c3e50', lineWidth: 5 }
//     });
//     Matter.Composite.add(this.world, this.elastic);

//     const mouse = Matter.Mouse.create(this.render.canvas);
//     const mouseConstraint = Matter.MouseConstraint.create(this.engine, {
//       mouse: mouse,
//       constraint: { stiffness: 0.2, render: { visible: false } }
//     });
//     Matter.Composite.add(this.world, mouseConstraint);
//     this.render.mouse = mouse;

//     Matter.Events.on(mouseConstraint, 'startdrag', (event: any) => {
//       if (event.body === this.rock && !this.isGameOver) {
//         this.isDragging = true;
//         this.isReleased = false;
//       }
//     });

//     Matter.Events.on(mouseConstraint, 'enddrag', (event: any) => {
//       if (event.body === this.rock && !this.isGameOver) {
//         this.isDragging = false;
//         this.isReleased = true;
//       }
//     });

//     Matter.Events.on(this.engine, 'afterUpdate', () => {
//       if (this.isReleased && this.elastic.bodyB) {
//         if (this.rock.position.x > this.elastic.pointA.x - 15) {
//           this.elastic.bodyB = null as any;
//           this.isReleased = false;
          
//           this.ngZone.run(() => {
//             this.shotsLeft--;
//             if (this.shotsLeft > 0 && this.score < this.winningScore) {
//               setTimeout(() => this.loadRock(), 2000);
//             } else if (!this.isGameOver) {
//               this.isGameOver = true;
//               this.stopGameTimer();
//               setTimeout(() => this.checkWinCondition(), 3500);
//             }
//             this.cdr.detectChanges();
//           });
//         }
//       }

//       this.particles.forEach(p => {
//         p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.035;
//       });
//       this.particles = this.particles.filter(p => p.life > 0);

//       this.scorePopups.forEach(p => {
//         p.y += p.vy; p.vy *= 0.98; p.life -= 0.025;
//       });
//       this.scorePopups = this.scorePopups.filter(p => p.life > 0);
//     });

//     Matter.Events.on(this.engine, 'collisionStart', (event: any) => {
//       event.pairs.forEach((pair: any) => {
//         let target = null;
//         if (pair.bodyA.label === 'target' && pair.bodyB.label === 'ground') target = pair.bodyA;
//         else if (pair.bodyB.label === 'target' && pair.bodyA.label === 'ground') target = pair.bodyB;

//         if (!target || target.isScored || this.isGameOver) return;

//         target.isScored = true;
        
//         this.ngZone.run(() => {
//           this.score++;
//           this.cdr.detectChanges();
//         });

//         target.render.fillStyle = '#95a5a6';
//         target.render.strokeStyle = '#718187';

//         for (let i = 0; i < 14; i++) {
//           const a = Math.random() * Math.PI * 2;
//           const speed = 1.5 + Math.random() * 3.5;
//           this.particles.push({
//             x: target.position.x, y: target.position.y - this.boxSize * 0.35,
//             vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1.5,
//             size: 2 + Math.random() * 3, life: 1, color: i % 2 ? '#ffffff' : '#ffd166'
//           });
//         }

//         this.scorePopups.push({ x: target.position.x, y: target.position.y - this.boxSize * 0.35, text: '+1', life: 1, vy: -1.2 });
//         this.showFeedback('+1', 520);

//         if (this.score >= this.winningScore && !this.isGameOver) {
//           this.isGameOver = true;
//           this.stopGameTimer();
//           this.showFeedback(`¡GANASTE! ${this.timerDisplay}`, 1500);
//           setTimeout(() => this.checkWinCondition(), 1100);
//         }
//       });
//     });

//     // Escudo try-catch para prevenir fallos silenciosos de compatibilidad en el Canvas
//     Matter.Events.on(this.render, 'afterRender', () => {
//       try {
//         const ctx = this.render.context;
//         const anchor = this.getAnchor();

//         ctx.save();
        
//         // Rectángulo redondeado compatible
//         ctx.fillStyle = '#6b7c93';
//         const bx = this.pivot.x - 30;
//         const by = this.pivot.y + 115;
//         const bw = 60;
//         const bh = 15;
//         const br = 5;
        
//         ctx.beginPath();
//         ctx.moveTo(bx + br, by);
//         ctx.lineTo(bx + bw - br, by);
//         ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + br);
//         ctx.lineTo(bx + bw, by + bh - br);
//         ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - br, by + bh);
//         ctx.lineTo(bx + br, by + bh);
//         ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - br);
//         ctx.lineTo(bx, by + br);
//         ctx.quadraticCurveTo(bx, by, bx + br, by);
//         ctx.fill();

//         ctx.beginPath();
//         ctx.moveTo(this.pivot.x, this.pivot.y + 115);
//         ctx.lineTo(anchor.x, anchor.y);
//         ctx.lineWidth = 26; 
//         ctx.strokeStyle = '#8e24aa';
//         ctx.lineCap = 'round';
//         ctx.stroke();

//         ctx.beginPath();
//         ctx.arc(anchor.x, anchor.y, 22, 0, 2 * Math.PI);
//         ctx.strokeStyle = '#ffca28'; 
//         ctx.lineWidth = 6; 
//         ctx.stroke();

//         ctx.beginPath();
//         ctx.arc(this.pivot.x, this.pivot.y + 115, 10, 0, 2 * Math.PI);
//         ctx.fillStyle = '#2c3e50'; 
//         ctx.fill();
        
//         ctx.restore();

//         // Bola apuntando y Trayectoria Blanca (Blindado sin depender de la versión de Matter.js)
//         if (this.rock && this.elastic && this.elastic.bodyB === this.rock && !this.isReleased && this.isDragging) {
//            const force = Matter.Vector.sub(this.elastic.pointA, this.rock.position);
//            const velocity = { x: force.x * 0.16, y: force.y * 0.16 };
           
//            ctx.save();
//            for (let i = 1; i <= 20; i++) {
//                const t = i * 1.5;
//                const px = this.rock.position.x + velocity.x * t;
//                // Utilizamos gravedad estándar de 1 para evitar crash de lectura
//                const py = this.rock.position.y + velocity.y * t + 0.5 * 1 * (t * t) * 0.1;
               
//                ctx.fillStyle = '#ffffff';
//                ctx.beginPath();
//                ctx.arc(px, py, 4, 0, 2 * Math.PI);
//                ctx.fill();
//            }
//            ctx.restore();
//         }
//       } catch (error) {
//         console.error("Error en dibujado extra de Matter.js: ", error);
//       }
//     });

//     Matter.Render.run(this.render);
//     this.runner = Matter.Runner.create();
//     Matter.Runner.run(this.runner, this.engine);
//   }

//   private loadRock() {
//     if (this.isGameOver) return;
//     this.rock = Matter.Bodies.circle(this.getAnchor().x, this.getAnchor().y, 18, {
//       density: 0.005, restitution: 0.5, frictionAir: 0.01, label: 'projectile',
//       render: { fillStyle: '#1a2b4c', strokeStyle: '#ffffff', lineWidth: 4 } 
//     });
//     if (this.elastic) this.elastic.bodyB = this.rock;
//     Matter.Composite.add(this.world, this.rock);
//   }

//   private showFeedback(text: string, duration = 600) {
//     this.ngZone.run(() => {
//       this.feedbackText = text;
//       this.showFeedbackMsg = true;
//       this.cdr.detectChanges();
//       clearTimeout(this.feedbackTimer);
//       this.feedbackTimer = setTimeout(() => {
//         this.showFeedbackMsg = false;
//         this.cdr.detectChanges();
//       }, duration);
//     });
//   }

//   private checkWinCondition() {
//     this.stopGameTimer();
//     const finalTime = this.timerDisplay;
//     if (this.score >= this.winningScore) {
//       alert(`¡Felicidades! Derribaste ${this.winningScore} bloques. ¡Has ganado!\n\nTiempo: ${finalTime}\nPuntuación: ${this.score} / ${this.winningScore}`);
//     } else {
//       alert(`¡Lástima! Te quedaste sin tiros.\n\nTiempo: ${finalTime}\nPuntuación Final: ${this.score} / ${this.winningScore}`);
//     }
//     this.ngZone.runOutsideAngular(() => this.initGame());
//   }

//   private resetGameTimer() {
//     if (this.timerInterval) clearInterval(this.timerInterval);
//     this.gameStartTime = performance.now();
//     this.gameElapsedSeconds = 0;
//     this.updateGameTimer();
//     this.timerInterval = setInterval(() => { if (!this.isGameOver) this.updateGameTimer(); }, 250);
//   }

//   private updateGameTimer() {
//     if (!this.gameStartTime) return;
//     this.gameElapsedSeconds = Math.floor((performance.now() - this.gameStartTime) / 1000);
//     const m = Math.floor(this.gameElapsedSeconds / 60);
//     const s = this.gameElapsedSeconds % 60;
//     this.ngZone.run(() => {
//       this.timerDisplay = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
//       this.cdr.detectChanges();
//     });
//   }

//   private stopGameTimer() {
//     this.updateGameTimer();
//     if (this.timerInterval) clearInterval(this.timerInterval);
//   }

//   private setupTrainCanvas() {
//     const canvas = this.backgroundCanvas.nativeElement as HTMLCanvasElement;
//     this.trainCtx = canvas.getContext('2d');
//     if(!this.trainCtx) return;
//     const dpr = Math.min(window.devicePixelRatio || 1, 2);
//     canvas.width = Math.floor(this.GAME_WIDTH * dpr);
//     canvas.height = Math.floor(this.GAME_HEIGHT * dpr);
//     this.trainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

//     this.train.width = Math.max(480, Math.min(620, this.GAME_WIDTH * 0.48));
//     this.train.height = Math.max(72, Math.min(96, this.GAME_HEIGHT * 0.12));
//     this.train.y = this.GAME_HEIGHT - 155;
//     this.train.x = -this.train.width - 80;
//     this.train.speed = Math.max(120, this.GAME_WIDTH * 0.12);
//     this.train.active = false;
//     this.train.nextDeparture = performance.now() + 3500;
//     this.trainLastTime = performance.now();

//     if (!this.animationFrameId) this.updateTrain(performance.now());
//   }

//   private updateTrain = (now: number) => {
//     if (!this.trainCtx) return;
//     const dt = Math.min((now - this.trainLastTime) / 1000, 0.05);
//     this.trainLastTime = now;

//     if (!this.train.active && now >= this.train.nextDeparture) {
//       this.train.active = true;
//       this.train.x = -this.train.width - 100;
//       this.train.speed = Math.max(120, this.GAME_WIDTH * 0.12);
//     }

//     if (this.train.active) {
//       this.train.x += this.train.speed * dt;
//       if (this.train.x > this.GAME_WIDTH + 120) {
//         this.train.active = false;
//         this.train.nextDeparture = now + 14000 + Math.random() * 12000;
//       }
//     }

//     this.drawTrainScene();
//     this.animationFrameId = requestAnimationFrame(this.updateTrain);
//   }

//   private drawTrainScene() {
//     const ctx = this.trainCtx;
//     if (!ctx) return;
//     ctx.clearRect(0, 0, this.GAME_WIDTH, this.GAME_HEIGHT);
//     const railY = this.GAME_HEIGHT - 123;
//     ctx.save();
//     ctx.fillStyle = 'rgba(72, 91, 95, 0.13)'; ctx.fillRect(0, railY + 18, this.GAME_WIDTH, 18);
//     ctx.fillStyle = 'rgba(83, 91, 92, 0.28)';
//     for (let x = -20; x < this.GAME_WIDTH + 40; x += 34) {
//       ctx.save(); ctx.translate(x, railY + 7); ctx.rotate(-0.035); ctx.fillRect(-9, -2, 18, 13); ctx.restore();
//     }
//     ctx.strokeStyle = 'rgba(68, 78, 83, 0.58)'; ctx.lineWidth = 3;
//     ctx.beginPath(); ctx.moveTo(0, railY); ctx.lineTo(this.GAME_WIDTH, railY);
//     ctx.moveTo(0, railY + 15); ctx.lineTo(this.GAME_WIDTH, railY + 15); ctx.stroke();
//     ctx.restore();
//   }
// }
import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef, HostListener, NgZone, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CrudService } from '../../services/crud.service';
import { HttpClientModule, HttpClient, HttpHeaders } from '@angular/common/http';
import * as Matter from 'matter-js';

@Component({
  selector: 'app-juego-catapulta',
  standalone: true,
  imports: [CommonModule, HttpClientModule],
  templateUrl: './juego-catapulta.component.html',
  styleUrls: ['./juego-catapulta.component.scss']
})
export class JuegoCatapultaComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('canvasContainer', { static: true }) canvasContainer!: ElementRef;
  @ViewChild('backgroundCanvas', { static: true }) backgroundCanvas!: ElementRef;

  // Variables de estado del juego (UI)
  score = 0;
  shotsLeft = 5;
  winningScore = 9;
  timerDisplay = '00:00';
  baseAngle = -45;
  
  showFeedbackMsg = false;
  feedbackText = '';

  // ==========================================
  // Variables para Sesión y Leaderboard
  // ==========================================
  nombreUsuario: string = 'Jugador';
  usuarioId: number = 0; 
  leaderboardData: any[] = [];
  mostrarLeaderboard: boolean = false;
  private http = inject(HttpClient); // Inyectamos HttpClient
  private crudService = inject(CrudService); // Inyectamos CrudService
  // ==========================================

  get displayAngle(): number {
    return Math.abs(this.baseAngle);
  }

  // Matter.js y físicas
  private engine!: Matter.Engine;
  private render!: Matter.Render;
  private runner!: Matter.Runner;
  private world!: Matter.World;
  private rock!: Matter.Body;
  private elastic!: Matter.Constraint;

  // Lógica interna
  private GAME_WIDTH = window.innerWidth;
  private GAME_HEIGHT = window.innerHeight;
  private isDragging = false;
  private isReleased = false;
  private isGameOver = false;
  
  private particles: any[] = [];
  private scorePopups: any[] = [];
  
  private pedHeight = 180;
  private boxSize = 35;
  private pedestalTopY = 0;
  private armLength = 70;
  private pivot = { x: 0, y: 0 };

  // Cronómetro
  private gameStartTime = 0;
  private gameElapsedSeconds = 0;
  private timerInterval: any = null;

  // Tren
  private trainCtx!: CanvasRenderingContext2D | null;
  private animationFrameId: number | null = null;
  private trainLastTime = 0;
  private train = { active: false, x: -520, speed: 150, width: 520, height: 82, y: 0, nextDeparture: 0, startedAt: 0 };

  private feedbackTimer: any;

  constructor(private ngZone: NgZone, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.updateDimensions();
    
    // ==========================================
    // Recuperamos la sesión del LocalStorage
    // ==========================================
    const usuarioGuardado = localStorage.getItem('usuarioSistema');
    if (usuarioGuardado) {
      this.nombreUsuario = usuarioGuardado;
    }
    
    // IMPORTANTE: Para que el backend pueda guardar el puntaje, necesitamos el ID del usuario.
    // Asegúrate de que al hacer login también guardas el ID en el localStorage.
    // Ejemplo: localStorage.setItem('idUsuario', '12');
    const idGuardado = localStorage.getItem('idUsuario');
    if (idGuardado) {
      this.usuarioId = parseInt(idGuardado, 10);
    } else {
      this.usuarioId = 1; // ID temporal de respaldo en caso de que no lo encuentre
    }

    this.cargarLeaderboard(); // Cargamos la tabla al iniciar
  }

  // ==========================================
  // Método para obtener la tabla
  // ==========================================
  cargarLeaderboard() {
    // Usamos el endpoint de tu controlador sin la URL base
    this.crudService.get('usuario-puntaje/mostrarLeaderboard').subscribe({
      next: (data: any) => {
        this.leaderboardData = data || [];
      },
      error: (err) => {
        console.error('Error al cargar la tabla de posiciones', err);
      }
    });
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      this.initGame();
    });
  }

  ngOnDestroy(): void {
    this.stopGameTimer();
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    if (this.render) Matter.Render.stop(this.render);
    if (this.runner) Matter.Runner.stop(this.runner);
    if (this.engine) Matter.Engine.clear(this.engine);
  }

  @HostListener('window:resize')
  onResize() {
    this.updateDimensions();
    if (this.trainCtx) this.setupTrainCanvas();
    this.ngZone.runOutsideAngular(() => this.initGame());
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent) {
    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') this.changeAngle(-5);
    if (key === 's' || key === 'arrowdown') this.changeAngle(5);
  }

  private updateDimensions() {
    this.GAME_WIDTH = window.innerWidth;
    this.GAME_HEIGHT = window.innerHeight;
    this.pivot = { x: this.GAME_WIDTH * 0.15, y: this.GAME_HEIGHT - 200 };
  }

  private getAnchor() {
    const rad = this.baseAngle * Math.PI / 180;
    return { x: this.pivot.x + Math.cos(rad) * this.armLength, y: this.pivot.y + Math.sin(rad) * this.armLength };
  }

  changeAngle(delta: number) {
    this.baseAngle += delta;
    if (this.baseAngle > 0) this.baseAngle = 0;
    if (this.baseAngle < -90) this.baseAngle = -90;
    this.cdr.detectChanges();

    const newAnchor = this.getAnchor();
    if (this.elastic) this.elastic.pointA = newAnchor;
    if (this.elastic && this.elastic.bodyB === this.rock && !this.isDragging) {
      Matter.Body.setPosition(this.rock, newAnchor);
      Matter.Body.setVelocity(this.rock, { x: 0, y: 0 });
    }
  }

  initGame() {
    if (this.engine) {
      Matter.Render.stop(this.render);
      Matter.Runner.stop(this.runner);
      Matter.Engine.clear(this.engine);
      this.canvasContainer.nativeElement.innerHTML = '';
    }

    this.setupTrainCanvas();

    this.ngZone.run(() => {
      this.score = 0;
      this.shotsLeft = 5;
      this.isGameOver = false;
      this.cdr.detectChanges();
    });

    this.particles = [];
    this.scorePopups = [];
    this.resetGameTimer();

    this.engine = Matter.Engine.create();
    this.world = this.engine.world;

    this.render = Matter.Render.create({
      element: this.canvasContainer.nativeElement,
      engine: this.engine,
      options: {
        width: this.GAME_WIDTH, height: this.GAME_HEIGHT, wireframes: false, background: 'transparent'
      }
    });

    const groundHeight = 70; 
    const ground = Matter.Bodies.rectangle(this.GAME_WIDTH / 2, this.GAME_HEIGHT - (groundHeight / 2), this.GAME_WIDTH * 2, groundHeight, { label: 'ground', isStatic: true, render: { visible: false } });
    const wallRight = Matter.Bodies.rectangle(this.GAME_WIDTH + 50, this.GAME_HEIGHT / 2, 100, this.GAME_HEIGHT, { isStatic: true });
    const wallLeft = Matter.Bodies.rectangle(-50, this.GAME_HEIGHT / 2, 100, this.GAME_HEIGHT, { isStatic: true });

    const pedWidth = 250;
    this.pedHeight = 180;
    const pedY = this.GAME_HEIGHT - groundHeight - (this.pedHeight / 2);
    this.pedestalTopY = pedY - (this.pedHeight / 2);
    const pedX = this.GAME_WIDTH * 0.75;
    
    const pedestal = Matter.Bodies.rectangle(pedX, pedY, pedWidth, this.pedHeight, {
      isStatic: true, chamfer: { radius: 5 }, render: { fillStyle: '#8fa0a8', strokeStyle: '#6b7b84', lineWidth: 2 } 
    });

    Matter.Composite.add(this.world, [ground, wallRight, wallLeft, pedestal]);

    const stackX = pedX - (this.boxSize * 1.5); 
    const stackY = this.pedestalTopY - (this.boxSize * 3); 

    const stack = Matter.Composites.stack(stackX, stackY, 3, 3, 0, 0, (x: number, y: number) => {
      return Matter.Bodies.rectangle(x, y, this.boxSize, this.boxSize, {
        label: 'target', restitution: 0.4, friction: 0.5, density: 0.002, 
        render: { fillStyle: '#f44336', strokeStyle: '#d32f2f', lineWidth: 2 } 
      });
    });
    Matter.Composite.add(this.world, stack);

    this.loadRock();
    this.elastic = Matter.Constraint.create({
      pointA: this.getAnchor(), bodyB: this.rock, stiffness: 0.04, damping: 0.1, render: { strokeStyle: '#2c3e50', lineWidth: 5 }
    });
    Matter.Composite.add(this.world, this.elastic);

    const mouse = Matter.Mouse.create(this.render.canvas);
    const mouseConstraint = Matter.MouseConstraint.create(this.engine, {
      mouse: mouse, constraint: { stiffness: 0.2, render: { visible: false } }
    });
    Matter.Composite.add(this.world, mouseConstraint);
    this.render.mouse = mouse;

    Matter.Events.on(mouseConstraint, 'startdrag', (event: any) => {
      if (event.body === this.rock && !this.isGameOver) { this.isDragging = true; this.isReleased = false; }
    });

    Matter.Events.on(mouseConstraint, 'enddrag', (event: any) => {
      if (event.body === this.rock && !this.isGameOver) { this.isDragging = false; this.isReleased = true; }
    });

    Matter.Events.on(this.engine, 'afterUpdate', () => {
      if (this.isReleased && this.elastic.bodyB) {
        if (this.rock.position.x > this.elastic.pointA.x - 15) {
          this.elastic.bodyB = null as any;
          this.isReleased = false;
          
          this.ngZone.run(() => {
            this.shotsLeft--;
            if (this.shotsLeft > 0 && this.score < this.winningScore) {
              setTimeout(() => this.loadRock(), 2000);
            } else if (!this.isGameOver) {
              this.isGameOver = true;
              this.stopGameTimer();
              setTimeout(() => this.checkWinCondition(), 3500);
            }
            this.cdr.detectChanges();
          });
        }
      }

      this.particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.035; });
      this.particles = this.particles.filter(p => p.life > 0);
      this.scorePopups.forEach(p => { p.y += p.vy; p.vy *= 0.98; p.life -= 0.025; });
      this.scorePopups = this.scorePopups.filter(p => p.life > 0);
    });

    Matter.Events.on(this.engine, 'collisionStart', (event: any) => {
      event.pairs.forEach((pair: any) => {
        let target = null;
        if (pair.bodyA.label === 'target' && pair.bodyB.label === 'ground') target = pair.bodyA;
        else if (pair.bodyB.label === 'target' && pair.bodyA.label === 'ground') target = pair.bodyB;

        if (!target || target.isScored || this.isGameOver) return;

        target.isScored = true;
        
        this.ngZone.run(() => {
          this.score++;
          this.cdr.detectChanges();
        });

        target.render.fillStyle = '#95a5a6';
        target.render.strokeStyle = '#718187';

        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2; const speed = 1.5 + Math.random() * 3.5;
          this.particles.push({
            x: target.position.x, y: target.position.y - this.boxSize * 0.35, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1.5,
            size: 2 + Math.random() * 3, life: 1, color: i % 2 ? '#ffffff' : '#ffd166'
          });
        }

        this.scorePopups.push({ x: target.position.x, y: target.position.y - this.boxSize * 0.35, text: '+1', life: 1, vy: -1.2 });
        this.showFeedback('+1', 520);

        if (this.score >= this.winningScore && !this.isGameOver) {
          this.isGameOver = true;
          this.stopGameTimer();
          this.showFeedback(`¡GANASTE! ${this.timerDisplay}`, 1500);
          setTimeout(() => this.checkWinCondition(), 1100);
        }
      });
    });

    Matter.Events.on(this.render, 'afterRender', () => {
      try {
        const ctx = this.render.context; const anchor = this.getAnchor();
        ctx.save();
        
        ctx.fillStyle = '#6b7c93';
        const bx = this.pivot.x - 30; const by = this.pivot.y + 115; const bw = 60; const bh = 15; const br = 5;
        ctx.beginPath(); ctx.moveTo(bx + br, by); ctx.lineTo(bx + bw - br, by); ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + br);
        ctx.lineTo(bx + bw, by + bh - br); ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - br, by + bh);
        ctx.lineTo(bx + br, by + bh); ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - br); ctx.lineTo(bx, by + br);
        ctx.quadraticCurveTo(bx, by, bx + br, by); ctx.fill();

        ctx.beginPath(); ctx.moveTo(this.pivot.x, this.pivot.y + 115); ctx.lineTo(anchor.x, anchor.y);
        ctx.lineWidth = 26; ctx.strokeStyle = '#8e24aa'; ctx.lineCap = 'round'; ctx.stroke();

        ctx.beginPath(); ctx.arc(anchor.x, anchor.y, 22, 0, 2 * Math.PI); ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 6; ctx.stroke();
        ctx.beginPath(); ctx.arc(this.pivot.x, this.pivot.y + 115, 10, 0, 2 * Math.PI); ctx.fillStyle = '#2c3e50'; ctx.fill();
        
        ctx.restore();

        if (this.rock && this.elastic && this.elastic.bodyB === this.rock && !this.isReleased && this.isDragging) {
           const force = Matter.Vector.sub(this.elastic.pointA, this.rock.position);
           const velocity = { x: force.x * 0.16, y: force.y * 0.16 };
           
           ctx.save();
           for (let i = 1; i <= 20; i++) {
               const t = i * 1.5;
               const px = this.rock.position.x + velocity.x * t;
               const py = this.rock.position.y + velocity.y * t + 0.5 * 1 * (t * t) * 0.1;
               ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px, py, 4, 0, 2 * Math.PI); ctx.fill();
           }
           ctx.restore();
        }
      } catch (error) {}
    });

    Matter.Render.run(this.render);
    this.runner = Matter.Runner.create();
    Matter.Runner.run(this.runner, this.engine);
  }

  private loadRock() {
    if (this.isGameOver) return;
    this.rock = Matter.Bodies.circle(this.getAnchor().x, this.getAnchor().y, 18, {
      density: 0.005, restitution: 0.5, frictionAir: 0.01, label: 'projectile',
      render: { fillStyle: '#1a2b4c', strokeStyle: '#ffffff', lineWidth: 4 } 
    });
    if (this.elastic) this.elastic.bodyB = this.rock;
    Matter.Composite.add(this.world, this.rock);
  }

  private showFeedback(text: string, duration = 600) {
    this.ngZone.run(() => {
      this.feedbackText = text; this.showFeedbackMsg = true; this.cdr.detectChanges();
      clearTimeout(this.feedbackTimer);
      this.feedbackTimer = setTimeout(() => { this.showFeedbackMsg = false; this.cdr.detectChanges(); }, duration);
    });
  }

  // ==========================================
  // Guardar puntaje al ganar el juego
  // ==========================================
  private checkWinCondition() {
    this.stopGameTimer();
    const finalTime = this.timerDisplay;
    
    if (this.score >= this.winningScore) {
      
      const payload = {
        username: this.nombreUsuario, // <-- Enviamos directamente el String username
        tiempoSegundos: this.gameElapsedSeconds
      };

      // Guardamos usando el CrudService (usando post o postGenerico según como lo tengas definido)
      this.crudService.post('usuario-puntaje/registrarPuntajeUsuario', payload).subscribe({
        next: () => {
          alert(`¡Felicidades ${this.nombreUsuario}! Derribaste ${this.winningScore} bloques.\nTu tiempo se ha guardado: ${finalTime}`);
          this.cargarLeaderboard(); // Refrescar la tabla
          this.ngZone.run(() => {
             this.mostrarLeaderboard = true; // Mostramos la tabla al ganar
             this.cdr.detectChanges();
          });
        },
        error: (err) => {
          console.error("Error al guardar:", err);
          alert(`Ganaste ${this.nombreUsuario}, pero ocurrió un error al guardar tu puntaje.`);
        }
      });

    } else {
      alert(`¡Lástima ${this.nombreUsuario}! Te quedaste sin tiros.\n\nTiempo: ${finalTime}\nPuntuación Final: ${this.score} / ${this.winningScore}`);
    }
  }

  private resetGameTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.gameStartTime = performance.now(); this.gameElapsedSeconds = 0; this.updateGameTimer();
    this.timerInterval = setInterval(() => { if (!this.isGameOver) this.updateGameTimer(); }, 250);
  }

  private updateGameTimer() {
    if (!this.gameStartTime) return;
    this.gameElapsedSeconds = Math.floor((performance.now() - this.gameStartTime) / 1000);
    const m = Math.floor(this.gameElapsedSeconds / 60); const s = this.gameElapsedSeconds % 60;
    this.ngZone.run(() => {
      this.timerDisplay = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      this.cdr.detectChanges();
    });
  }

  private stopGameTimer() { this.updateGameTimer(); if (this.timerInterval) clearInterval(this.timerInterval); }

  private setupTrainCanvas() {
    const canvas = this.backgroundCanvas.nativeElement as HTMLCanvasElement;
    this.trainCtx = canvas.getContext('2d');
    if(!this.trainCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(this.GAME_WIDTH * dpr); canvas.height = Math.floor(this.GAME_HEIGHT * dpr);
    this.trainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.train.width = Math.max(480, Math.min(620, this.GAME_WIDTH * 0.48)); this.train.height = Math.max(72, Math.min(96, this.GAME_HEIGHT * 0.12));
    this.train.y = this.GAME_HEIGHT - 155; this.train.x = -this.train.width - 80;
    this.train.speed = Math.max(120, this.GAME_WIDTH * 0.12); this.train.active = false;
    this.train.nextDeparture = performance.now() + 3500; this.trainLastTime = performance.now();

    if (!this.animationFrameId) this.updateTrain(performance.now());
  }

  private updateTrain = (now: number) => {
    if (!this.trainCtx) return;
    const dt = Math.min((now - this.trainLastTime) / 1000, 0.05); this.trainLastTime = now;

    if (!this.train.active && now >= this.train.nextDeparture) {
      this.train.active = true; this.train.x = -this.train.width - 100; this.train.speed = Math.max(120, this.GAME_WIDTH * 0.12);
    }

    if (this.train.active) {
      this.train.x += this.train.speed * dt;
      if (this.train.x > this.GAME_WIDTH + 120) { this.train.active = false; this.train.nextDeparture = now + 14000 + Math.random() * 12000; }
    }
    this.drawTrainScene(); this.animationFrameId = requestAnimationFrame(this.updateTrain);
  }

  private drawTrainScene() {
    const ctx = this.trainCtx; if (!ctx) return;
    ctx.clearRect(0, 0, this.GAME_WIDTH, this.GAME_HEIGHT); const railY = this.GAME_HEIGHT - 123;
    ctx.save(); ctx.fillStyle = 'rgba(72, 91, 95, 0.13)'; ctx.fillRect(0, railY + 18, this.GAME_WIDTH, 18);
    ctx.fillStyle = 'rgba(83, 91, 92, 0.28)';
    for (let x = -20; x < this.GAME_WIDTH + 40; x += 34) {
      ctx.save(); ctx.translate(x, railY + 7); ctx.rotate(-0.035); ctx.fillRect(-9, -2, 18, 13); ctx.restore();
    }
    ctx.strokeStyle = 'rgba(68, 78, 83, 0.58)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, railY); ctx.lineTo(this.GAME_WIDTH, railY);
    ctx.moveTo(0, railY + 15); ctx.lineTo(this.GAME_WIDTH, railY + 15); ctx.stroke();
    ctx.restore();
  }

}