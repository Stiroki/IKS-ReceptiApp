import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, map, tap } from 'rxjs';
import { User, UserRole } from '../models/user.model';

interface AuthResponseDto {
  token: string;
  username: string;
  role: UserRole;
}

interface UserProfileDto {
  id: number;
  username: string;
  role: UserRole;
  profileImageUrl?: string;
  region?: string;
  bio?: string;
  recipesCount?: number;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly API_URL = 'http://localhost:8080/api';
  private readonly BACKEND_ORIGIN = 'http://localhost:8080';
  private readonly USERS_KEY = 'kt1_users';
  private readonly ACTIVE_USER_KEY = 'kt1_active_user_id';
  private readonly TOKEN_KEY = 'jwt_token';

  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly DEMO_CREDENTIALS: Record<string, string> = {
    milana_chef: 'admin123',
    marko_kuvar: 'user123'
  };

  private initialUsers: User[] = [
    {
      id: 1,
      username: 'milana_chef',
      email: 'milana@ftn.uns.ac.rs',
      role: 'ADMIN',
      profileImageUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300',
      region: 'Vojvodina, Srbija',
      bio: 'Ljubitelj domaće kuhinje i brzih recepata.',
      publishedRecipesCount: 2
    },
    {
      id: 2,
      username: 'marko_kuvar',
      email: 'marko@ftn.uns.ac.rs',
      role: 'USER',
      profileImageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300',
      region: 'Šumadija, Srbija',
      bio: 'Tradicionalna jela i specijaliteti sa roštilja.',
      publishedRecipesCount: 1
    }
  ];

  private usersSubject = new BehaviorSubject<User[]>(this.loadUsers());
  private currentUserSubject = new BehaviorSubject<User>(this.loadActiveUser());

  constructor() {
    if (this.isBrowser) {
      const activeUsername = this.currentUserSubject.value.username;
      this.loginAndSyncUser(activeUsername);
      for (const u of this.initialUsers) {
        if (u.username !== activeUsername) {
          this.fetchUserProfile(u.username);
        }
      }
    }
  }

  private loadUsers(): User[] {
    if (!this.isBrowser) return this.initialUsers;
    const saved = window.localStorage.getItem(this.USERS_KEY);
    if (!saved) return this.initialUsers;

    const parsed: User[] = JSON.parse(saved);
    const merged = [...parsed];
    for (const defUser of this.initialUsers) {
      if (!merged.some(u => u.username === defUser.username)) {
        merged.push(defUser);
      }
    }
    return merged;
  }

  private loadActiveUser(): User {
    const users = this.usersSubject.value;
    if (!this.isBrowser) return users[0];
    const savedId = Number(window.localStorage.getItem(this.ACTIVE_USER_KEY));
    return users.find(u => u.id === savedId) || users[0];
  }

  private saveUsers(users: User[]): void {
    if (this.isBrowser) {
      window.localStorage.setItem(this.USERS_KEY, JSON.stringify(users));
    }
    this.usersSubject.next(users);
  }

  private normalizeImageUrl(url?: string): string | undefined {
    if (!url) return url;
    return url.startsWith('/uploads') ? `${this.BACKEND_ORIGIN}${url}` : url;
  }

  private mapBackendUser(dto: UserProfileDto, fallback?: User): User {
    return {
      id: dto.id ?? fallback?.id ?? 1,
      username: dto.username,
      email: fallback?.email ?? `${dto.username}@ftn.uns.ac.rs`,
      role: dto.role ?? fallback?.role ?? 'USER',
      profileImageUrl: this.normalizeImageUrl(dto.profileImageUrl) ?? fallback?.profileImageUrl,
      region: dto.region ?? fallback?.region,
      bio: dto.bio ?? fallback?.bio,
      publishedRecipesCount: dto.recipesCount ?? fallback?.publishedRecipesCount ?? 0
    };
  }

  private upsertUser(mapped: User): void {
    const updatedUsers = this.usersSubject.value.map(u =>
      u.username === mapped.username ? mapped : u
    );
    if (!updatedUsers.some(u => u.username === mapped.username)) {
      updatedUsers.push(mapped);
    }
    this.saveUsers(updatedUsers);

    if (this.currentUserSubject.value.username === mapped.username) {
      this.currentUserSubject.next({ ...mapped });
    }
  }

  loginAndSyncUser(username: string): void {
    const password = this.DEMO_CREDENTIALS[username] ?? 'admin123';
    this.http.post<AuthResponseDto>(`${this.API_URL}/auth/login`, { username, password }).subscribe({
      next: (res) => {
        if (this.isBrowser && res?.token) {
          window.localStorage.setItem(this.TOKEN_KEY, res.token);
        }
        this.fetchUserProfile(username);
      },
      error: (err) => console.error('Login greška:', err)
    });
  }

  fetchUserProfile(username: string): void {
    const fallback = this.usersSubject.value.find(u => u.username === username);
    this.http.get<UserProfileDto>(`${this.API_URL}/users/${username}`).subscribe({
      next: (dto) => this.upsertUser(this.mapBackendUser(dto, fallback)),
      error: (err) => console.error(`Greška pri učitavanju profila ${username}:`, err)
    });
  }

  getCurrentUser(): Observable<User> {
    return this.currentUserSubject.asObservable();
  }

  get currentUserValue(): User {
    return this.currentUserSubject.value;
  }

  getUserByUsername(username: string): User | undefined {
    return this.usersSubject.value.find(u => u.username === username);
  }

  toggleActiveUser(): void {
    const users = this.usersSubject.value;
    const currentIndex = users.findIndex(u => u.username === this.currentUserSubject.value.username);
    const nextUser = users[(currentIndex + 1) % users.length];

    if (this.isBrowser) {
      window.localStorage.setItem(this.ACTIVE_USER_KEY, String(nextUser.id));
    }
    this.currentUserSubject.next({ ...nextUser });
    this.loginAndSyncUser(nextUser.username);
  }

  switchRole(role: UserRole): void {
    const updated = { ...this.currentUserSubject.value, role };
    const users = this.usersSubject.value.map(u => (u.id === updated.id ? updated : u));
    this.saveUsers(users);
    this.currentUserSubject.next(updated);
  }

  updateProfile(userId: number, changes: { profileImageUrl?: string; bio?: string; region?: string }): void {
    const target = this.usersSubject.value.find(u => u.id === userId) ?? this.currentUserSubject.value;
    const optimistic: User = { ...target, ...changes };
    this.upsertUser(optimistic);

    this.http.put<UserProfileDto>(`${this.API_URL}/users/${target.username}`, {
      region: optimistic.region ?? '',
      bio: optimistic.bio ?? '',
      profileImageUrl: optimistic.profileImageUrl ?? ''
    }).subscribe({
      next: (dto) => this.upsertUser(this.mapBackendUser(dto, optimistic)),
      error: (err) => console.error('Greška pri izmeni profila:', err)
    });
  }

  uploadAvatar(username: string, file: File): Observable<User> {
    const formData = new FormData();
    formData.append('file', file);
    const fallback = this.getUserByUsername(username);

    return this.http.post<UserProfileDto>(`${this.API_URL}/users/${username}/avatar`, formData).pipe(
      map((dto) => this.mapBackendUser(dto, fallback)),
      tap((user) => this.upsertUser(user))
    );
  }

  updateRecipeCount(userId: number, count: number): void {
    const users = this.usersSubject.value.map(u =>
      u.id === userId ? { ...u, publishedRecipesCount: count } : u
    );
    this.saveUsers(users);
    if (this.currentUserSubject.value.id === userId) {
      this.currentUserSubject.next({ ...this.currentUserSubject.value, publishedRecipesCount: count });
    }
  }
}
