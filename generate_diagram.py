import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, ConnectionPatch

def create_architecture_diagram(output_png_path, output_svg_path):
    # Set high DPI and figure size for thesis print quality (width x height in inches)
    fig, ax = plt.subplots(figsize=(13, 15), dpi=300)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 105)
    ax.axis('off')
    
    # Background color
    fig.patch.set_facecolor('#FFFFFF')
    ax.set_facecolor('#FFFFFF')
    
    # Helper to draw modern card/box
    def draw_node(x, y, w, h, title, subtitle=None, badge=None, 
                  bg_color='#F8FAFC', border_color='#64748B', 
                  title_color='#0F172A', sub_color='#475569',
                  badge_bg='#E2E8F0', badge_color='#334155'):
        # Card body
        card = FancyBboxPatch(
            (x - w/2, y - h/2), w, h,
            boxstyle="round,pad=0.6,rounding_size=1.2",
            facecolor=bg_color,
            edgecolor=border_color,
            linewidth=2,
            zorder=3
        )
        ax.add_patch(card)
        
        # Subtitle or port badge
        if subtitle and badge:
            ax.text(x, y + 1.8, title, ha='center', va='center', 
                    fontsize=12, fontweight='bold', color=title_color, zorder=4, family='sans-serif')
            ax.text(x, y - 0.4, subtitle, ha='center', va='center', 
                    fontsize=9.5, fontweight='medium', color=sub_color, zorder=4, family='sans-serif')
            # Small badge pill
            bw, bh = len(badge) * 0.9 + 2, 2.2
            badge_box = FancyBboxPatch(
                (x - bw/2, y - 2.8 - bh/2), bw, bh,
                boxstyle="round,pad=0.2,rounding_size=0.8",
                facecolor=badge_bg, edgecolor=border_color,
                linewidth=1, zorder=4
            )
            ax.add_patch(badge_box)
            ax.text(x, y - 2.8, badge, ha='center', va='center',
                    fontsize=8.5, fontweight='bold', color=badge_color, zorder=5, family='sans-serif')
        elif subtitle:
            ax.text(x, y + 1.2, title, ha='center', va='center', 
                    fontsize=12, fontweight='bold', color=title_color, zorder=4, family='sans-serif')
            ax.text(x, y - 1.4, subtitle, ha='center', va='center', 
                    fontsize=9.5, fontweight='medium', color=sub_color, zorder=4, family='sans-serif')
        else:
            ax.text(x, y, title, ha='center', va='center', 
                    fontsize=12, fontweight='bold', color=title_color, zorder=4, family='sans-serif')
            
        return (x, y, w, h)

    # Helper for network zone / layer backdrop
    def draw_network_band(y_center, height, label, color='#F1F5F9', border='#CBD5E1', label_color='#475569'):
        rect = FancyBboxPatch(
            (4, y_center - height/2), 92, height,
            boxstyle="round,pad=0.5,rounding_size=1.5",
            facecolor=color, edgecolor=border,
            linewidth=1.5, linestyle='--', zorder=1
        )
        ax.add_patch(rect)
        # Network tag on top left
        tag = FancyBboxPatch(
            (6, y_center + height/2 - 2.2), len(label)*1.1 + 3, 2.8,
            boxstyle="round,pad=0.3,rounding_size=0.6",
            facecolor=border, edgecolor='none', zorder=2
        )
        ax.add_patch(tag)
        ax.text(6 + (len(label)*1.1 + 3)/2, y_center + height/2 - 0.8, label,
                ha='center', va='center', fontsize=9, fontweight='bold', color=label_color, zorder=3)

    # 1. Title Header
    ax.text(50, 100.5, "Figura: Arquitectura de Red y Topología de Contenedores Docker",
            ha='center', va='center', fontsize=14, fontweight='bold', color='#1E293B', family='sans-serif')
    ax.text(50, 98.2, "Plataforma de Biblioteca Digital con Microservicios Seguros (UTP)",
            ha='center', va='center', fontsize=10.5, fontstyle='italic', color='#64748B', family='sans-serif')

    # Draw Network Background Bands
    # frontend_net band
    draw_network_band(77, 18, "RED VIRTUAL: frontend_net (Bridge)", color='#EEF2FF', border='#818CF8', label_color='#3730A3')
    # backend_net band
    draw_network_band(50, 31, "RED VIRTUAL: backend_net (Bridge)", color='#F0FDF4', border='#86EFAC', label_color='#166534')
    # data_net band
    draw_network_band(14, 21, "RED VIRTUAL: data_net (Isolated / internal: true)", color='#FEF2F2', border='#FCA5A5', label_color='#991B1B')

    # Coordinates and Nodes
    # 1. Cliente Web / Navegador (Host / Exterior)
    draw_node(50, 92, 34, 6.5, 
              "Cliente Web / Navegador", 
              "Interfaz de Usuario (SPA React)", 
              bg_color='#FFFFFF', border_color='#0284C7', title_color='#0369A1', sub_color='#0284C7')

    # 2. library_frontend
    draw_node(50, 80, 32, 7.5,
              "library_frontend",
              "Servidor Web Nginx / Vite",
              badge="Puerto Host/Contenedor: 5173",
              bg_color='#FFFFFF', border_color='#6366F1', title_color='#312E81', sub_color='#4338CA',
              badge_bg='#EEF2FF', badge_color='#3730A3')

    # 3. library_gateway
    draw_node(50, 64, 32, 7.5,
              "library_gateway",
              "API Gateway / Reverse Proxy FastAPI",
              badge="Puerto Host/Contenedor: 8000",
              bg_color='#FFFFFF', border_color='#059669', title_color='#064E3B', sub_color='#047857',
              badge_bg='#ECFDF5', badge_color='#065F46')

    # 4. Microservicios Backend (3 columnas)
    # svc_auth (col 1: x = 20)
    draw_node(20, 48, 24, 7.5,
              "svc_auth",
              "Servicio Autenticación JWT",
              badge="Puerto: 8001",
              bg_color='#FFFFFF', border_color='#D97706', title_color='#78350F', sub_color='#B45309',
              badge_bg='#FFFBEB', badge_color='#92400E')

    # svc_catalog (col 2: x = 50)
    draw_node(50, 48, 24, 7.5,
              "svc_catalog",
              "Servicio Catálogo Digital",
              badge="Puerto: 8002",
              bg_color='#FFFFFF', border_color='#0284C7', title_color='#0C4A6E', sub_color='#0369A1',
              badge_bg='#F0F9FF', badge_color='#075985')

    # svc_loans (col 3: x = 80)
    draw_node(80, 48, 24, 7.5,
              "svc_loans",
              "Servicio Préstamos y Tickets",
              badge="Puerto: 8003",
              bg_color='#FFFFFF', border_color='#7C3AED', title_color='#4C1D95', sub_color='#6D28D9',
              badge_bg='#FAF5FF', badge_color='#5B21B6')

    # 5. Servicios de Apoyo (Caché y Objeto S3)
    # library_redis (x = 35)
    draw_node(35, 34, 25, 7.2,
              "library_redis",
              "Caché en Memoria (Redis 7)",
              badge="Puerto: 6379",
              bg_color='#FFFFFF', border_color='#E11D48', title_color='#881337', sub_color='#BE123C',
              badge_bg='#FFF1F2', badge_color='#9F1239')

    # library_minio (x = 65)
    draw_node(65, 34, 27, 7.2,
              "library_minio",
              "Almacenamiento S3 (MinIO)",
              badge="Puertos: 9000 (API) / 9001 (Web)",
              bg_color='#FFFFFF', border_color='#D97706', title_color='#78350F', sub_color='#B45309',
              badge_bg='#FEF3C7', badge_color='#92400E')

    # 6. Base de Datos Central
    # library_postgres (x = 50, y = 14)
    draw_node(50, 13.5, 38, 8.2,
              "library_postgres",
              "PostgreSQL 17.2 (auth, catalog, loans schemas)",
              badge="Puerto Contenedor: 5432  |  Host: 5433",
              bg_color='#FFFFFF', border_color='#2563EB', title_color='#1E3A8A', sub_color='#1D4ED8',
              badge_bg='#EFF6FF', badge_color='#1E40AF')

    # ARROWS & CONNECTIONS
    def draw_arrow(x1, y1, x2, y2, label=None, color='#334155', style='->', lw=2, dashed=False, label_pos=(0,0)):
        ls = '--' if dashed else '-'
        arrow = FancyArrowPatch(
            (x1, y1), (x2, y2),
            arrowstyle='-|>,head_length=5,head_width=3.5',
            color=color, linewidth=lw, linestyle=ls,
            mutation_scale=12, zorder=5
        )
        ax.add_patch(arrow)
        if label:
            lx = (x1 + x2)/2 + label_pos[0]
            ly = (y1 + y2)/2 + label_pos[1]
            ax.text(lx, ly, label, ha='center', va='center',
                    fontsize=8.5, fontweight='bold', color=color,
                    bbox=dict(boxstyle='round,pad=0.25', facecolor='#FFFFFF', edgecolor=color, alpha=0.9, lw=0.8),
                    zorder=6, family='sans-serif')

    # Connection: Cliente -> Frontend
    draw_arrow(50, 88.75, 50, 83.75, label="HTTP :5173", color='#0284C7', lw=2.2)

    # Connection: Frontend -> Gateway
    draw_arrow(50, 76.25, 50, 67.75, label="Proxy REST /api/v1/* (:8000)", color='#4338CA', lw=2.2)

    # Connection: Gateway -> Microservicios (fan-out)
    # Fork point at (50, 58)
    line1 = patches.ConnectionPatch((50, 60.25), (50, 57), "data", "data", color='#059669', linewidth=2, zorder=5)
    ax.add_patch(line1)
    line2 = patches.ConnectionPatch((20, 57), (80, 57), "data", "data", color='#059669', linewidth=2, zorder=5)
    ax.add_patch(line2)

    # Branch to svc_auth
    draw_arrow(20, 57, 20, 51.75, label="auth/*", color='#059669', lw=2, label_pos=(0, 2))
    # Branch to svc_catalog
    draw_arrow(50, 57, 50, 51.75, label="catalog/*", color='#059669', lw=2, label_pos=(0, 2))
    # Branch to svc_loans
    draw_arrow(80, 57, 80, 51.75, label="loans/*", color='#059669', lw=2, label_pos=(0, 2))

    # Connection: Catalog -> Redis (Cache)
    # From svc_catalog bottom left to Redis top
    draw_arrow(45, 44.25, 38, 37.6, label="Caché", color='#E11D48', lw=1.8, label_pos=(-2.5, 0.5))

    # Connection: Catalog -> MinIO (Upload covers / query metadata)
    draw_arrow(55, 44.25, 62, 37.6, label="S3 Portadas", color='#D97706', lw=1.8, label_pos=(3, 0.5))

    # Connection: Loans -> MinIO (Streaming DRM tickets / files)
    draw_arrow(78, 44.25, 70, 37.6, label="S3 PDF Stream", color='#7C3AED', lw=1.8, label_pos=(3.5, 0))

    # Connections to PostgreSQL (via data_net)
    # Auth -> Postgres
    # Go down from svc_auth (20, 44.25) -> (20, 26) -> (36, 17.6)
    p_auth = patches.ConnectionPatch((20, 44.25), (20, 24), "data", "data", color='#2563EB', linewidth=1.8, linestyle='-', zorder=4)
    ax.add_patch(p_auth)
    draw_arrow(20, 24, 33, 17.6, color='#2563EB', lw=1.8)

    # Catalog & Redis -> Postgres bus
    # Center connection from catalog (50, 44.25) directly or through middle
    # From Redis to Postgres (Redis is cache only, but loans & catalog hit postgres)
    # Catalog -> Postgres (between Redis and Minio: x=50)
    draw_arrow(50, 37.6, 50, 17.6, label="SQL (catalog_schema)", color='#2563EB', lw=1.8, label_pos=(0, 5))

    # Loans -> Postgres
    # Go down from svc_loans (80, 44.25) -> (80, 24) -> (67, 17.6)
    p_loans = patches.ConnectionPatch((80, 44.25), (80, 24), "data", "data", color='#2563EB', linewidth=1.8, linestyle='-', zorder=4)
    ax.add_patch(p_loans)
    draw_arrow(80, 24, 67, 17.6, color='#2563EB', lw=1.8)

    # Subnet Legend box in bottom-left
    legend_bg = FancyBboxPatch(
        (5, 1.5), 90, 5.5,
        boxstyle="round,pad=0.3,rounding_size=0.8",
        facecolor='#F8FAFC', edgecolor='#CBD5E1', linewidth=1.2, zorder=6
    )
    ax.add_patch(legend_bg)
    ax.text(7, 4.3, "CONVENCIONES DE RED:", fontsize=8.5, fontweight='bold', color='#334155', va='center')
    
    # Legend dots & items
    # Item 1: frontend_net
    ax.plot([25, 27], [4.3, 4.3], color='#818CF8', lw=3, zorder=7)
    ax.text(28, 4.3, "frontend_net: Exposición Web y Gateway", fontsize=8, color='#3730A3', va='center', fontweight='medium')
    
    # Item 2: backend_net
    ax.plot([54, 56], [4.3, 4.3], color='#86EFAC', lw=3, zorder=7)
    ax.text(57, 4.3, "backend_net: Comunicación entre Microservicios y S3", fontsize=8, color='#166534', va='center', fontweight='medium')

    # Item 3: data_net
    ax.plot([79, 81], [4.3, 4.3], color='#FCA5A5', lw=3, zorder=7)
    ax.text(82, 4.3, "data_net: Aislada (PostgreSQL)", fontsize=8, color='#991B1B', va='center', fontweight='medium')

    plt.tight_layout()
    plt.savefig(output_png_path, dpi=300, bbox_inches='tight', facecolor='#FFFFFF')
    plt.savefig(output_svg_path, format='svg', bbox_inches='tight', facecolor='#FFFFFF')
    plt.close()
    print(f"Diagram successfully generated at:\n{output_png_path}\n{output_svg_path}")

if __name__ == '__main__':
    artifact_dir = r"C:\Users\samyc\.gemini\antigravity\brain\d0ad5b10-854c-4ade-8df1-afb6af3af56c"
    project_diagrams_dir = r"c:\Users\samyc\Documents\Proyecto_Tesis\blibliotec\docs\diagrams"
    os.makedirs(project_diagrams_dir, exist_ok=True)
    
    # Generate in artifacts and in project folder
    artifact_png = os.path.join(artifact_dir, "diagrama_arquitectura_contenedores.png")
    artifact_svg = os.path.join(artifact_dir, "diagrama_arquitectura_contenedores.svg")
    create_architecture_diagram(artifact_png, artifact_svg)
    
    # Also copy to docs/diagrams
    import shutil
    shutil.copy(artifact_png, os.path.join(project_diagrams_dir, "diagrama_arquitectura_contenedores.png"))
    shutil.copy(artifact_svg, os.path.join(project_diagrams_dir, "diagrama_arquitectura_contenedores.svg"))
    print("Copied to project docs/diagrams folder as well.")
