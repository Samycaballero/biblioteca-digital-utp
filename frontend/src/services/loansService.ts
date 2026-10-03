import { api } from './api';

export interface Loan {
  id: string;
  user_id: string;
  book_id: string;
  loan_date: string;
  expiration_date: string;
  status: 'ACTIVE' | 'RETURNED' | 'EXPIRED';
  ip_address?: string;
  book_title?: string;
}

export interface EphemeralTicketResponse {
  ticket_url: string;
  expires_in_seconds: number;
  loan_id: string;
  book_id: string;
  book_title?: string;
  expiration_date: string;
}

export interface LoanReturnResponse {
  id: string;
  status: string;
  message: string;
}

export const loansService = {
  async requestLoan(bookId: string): Promise<Loan> {
    const response = await api.post<Loan>('/loans/request', { book_id: bookId });
    return response.data;
  },

  async getMyLoans(): Promise<Loan[]> {
    const response = await api.get<Loan[]>('/loans/my-loans');
    return response.data;
  },

  async getEphemeralTicket(loanId: string): Promise<EphemeralTicketResponse> {
    const response = await api.get<EphemeralTicketResponse>(`/loans/${loanId}/ticket`);
    return response.data;
  },

  async returnLoan(loanId: string): Promise<LoanReturnResponse> {
    const response = await api.post<LoanReturnResponse>(`/loans/${loanId}/return`);
    return response.data;
  },
};
