import { api } from './api';

export interface Category {
  id: number;
  name: string;
  description?: string;
}

export interface Author {
  id: number;
  full_name: string;
  biography?: string;
}

export interface Book {
  id: string;
  title: string;
  isbn?: string;
  publication_year: number;
  publisher?: string;
  description?: string;
  cover_image_key?: string;
  file_object_key: string;
  file_size_bytes: number;
  is_available: boolean;
  created_at: string;
  category?: Category;
  authors: Author[];
}

export interface BookListResponse {
  total: number;
  skip: number;
  limit: number;
  items: Book[];
}

export interface BookQueryParams {
  query?: string;
  category_id?: number;
  is_available?: boolean;
  skip?: number;
  limit?: number;
}

export const catalogService = {
  async getBooks(params?: BookQueryParams): Promise<BookListResponse> {
    const response = await api.get<BookListResponse>('/catalog/books', { params });
    return response.data;
  },

  async getBookById(id: string): Promise<Book> {
    const response = await api.get<Book>(`/catalog/books/${id}`);
    return response.data;
  },

  async getCategories(): Promise<Category[]> {
    const response = await api.get<Category[]>('/catalog/categories');
    return response.data;
  },

  async getAuthors(): Promise<Author[]> {
    const response = await api.get<Author[]>('/catalog/authors');
    return response.data;
  },

  async createAuthor(data: { full_name: string; biography?: string }): Promise<Author> {
    const response = await api.post<Author>('/catalog/authors', data);
    return response.data;
  },

  async uploadBook(formData: FormData): Promise<Book> {
    const response = await api.post<Book>('/catalog/books/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
};
